#!/usr/bin/env bash
# 拾光笔记 Android WebView 客户端命令行构建脚本（Windows Git Bash）
# 依赖：JDK 17+（实测 Oracle JDK 25）、Android SDK（build-tools 34.0.0、platforms/android-34）、Python 3
# 用法：在 Git Bash 中执行 bash build_apk.sh
# 可用环境变量覆盖：JAVA_HOME、ANDROID_SDK_ROOT、H5_SRC
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

# 1) JDK：优先 JAVA_HOME，否则使用本机已安装的 JDK
if [ -n "${JAVA_HOME:-}" ] && [ -x "$(cygpath -u "$JAVA_HOME" 2>/dev/null)/bin/javac.exe" ]; then
  JH="$(cygpath -u "$JAVA_HOME")"
elif [ -x "/d/JavaDK/bin/javac.exe" ]; then
  JH="/d/JavaDK"
else
  JH="/d/IntelliJ IDEA 2025.2.3/jbr"
fi
if [ ! -x "$JH/bin/javac.exe" ]; then echo "找不到 JDK，请设置 JAVA_HOME"; exit 1; fi
if [ -x "$JH/bin/jar.exe" ] || true; then :; fi

# 2) Android SDK
SDK="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-/d/Android/Sdk}}"
BT="$SDK/build-tools/34.0.0"
AJ="$SDK/platforms/android-34/android.jar"
if [ ! -f "$BT/aapt2.exe" ]; then echo "找不到 Android build-tools 34.0.0：$BT"; exit 1; fi
if [ ! -f "$AJ" ]; then echo "找不到 android-34 平台：$AJ"; exit 1; fi

# 3) 同步最新的 H5 构建产物到 assets/www（若 npm 工程已构建）
H5_SRC="${H5_SRC:-$ROOT/../uni-app端（npm工程）/dist/build/h5}"
if [ -d "$H5_SRC" ]; then
  echo "[1/7] 同步 H5 产物到 assets/www"
  rm -rf "$ROOT/assets/www"
  mkdir -p "$ROOT/assets/www"
  cp -r "$H5_SRC/." "$ROOT/assets/www/"
else
  echo "[1/7] 未找到 H5 构建产物（$H5_SRC），使用 assets/www 现有文件"
fi

BUILD="$ROOT/build"
rm -rf "$BUILD"
mkdir -p "$BUILD/gen" "$BUILD/classes" "$BUILD/dex"

echo "[2/7] aapt2 编译资源与链接 APK 基础包"
"$BT/aapt2.exe" compile --dir res -o build/res.zip
"$BT/aapt2.exe" link -o build/base.apk -I "$AJ" --manifest AndroidManifest.xml \
  -R build/res.zip -A assets --java build/gen --auto-add-overlay \
  --min-sdk-version 21 --target-sdk-version 34

echo "[3/7] javac 编译 Java 源码"
"$JH/bin/javac.exe" -encoding UTF-8 -source 8 -target 8 -bootclasspath "$AJ" \
  -d build/classes build/gen/com/picknote/app/R.java \
  src/com/picknote/app/MainActivity.java src/com/picknote/app/AssetWebViewClient.java

echo "[4/7] d8 生成 classes.dex"
JH_WIN="$(cygpath -w "$JH")"
SDK_WIN="$(cygpath -w "$SDK")"
JAVA_HOME="$JH_WIN" cmd //c "$SDK_WIN\\build-tools\\34.0.0\\d8.bat --lib $SDK_WIN\\platforms\\android-34\\android.jar --min-api 21 --output build\\dex build\\classes\\com\\picknote\\app\\*.class"

echo "[5/7] 合并 classes.dex 并 zipalign"
python - "build/base.apk" "build/dex/classes.dex" "build/unaligned.apk" <<'PY'
import sys, zipfile
base, dex, out = sys.argv[1], sys.argv[2], sys.argv[3]
with zipfile.ZipFile(base) as zin, zipfile.ZipFile(out, 'w') as zout:
    for item in zin.infolist():
        data = zin.read(item.filename)
        zi = zipfile.ZipInfo(item.filename, item.date_time)
        zi.compress_type = item.compress_type
        zi.external_attr = item.external_attr
        zout.writestr(zi, data)
    zout.write(dex, 'classes.dex', compress_type=zipfile.ZIP_DEFLATED)
print('  dex merged:', out)
PY
"$BT/zipalign.exe" -f -p 4 build/unaligned.apk build/aligned.apk

echo "[6/7] 签名（首次构建自动生成调试用自签名证书）"
if [ ! -f "$ROOT/picknote-debug.keystore" ]; then
  "$JH/bin/keytool.exe" -genkeypair -keystore picknote-debug.keystore -alias picknote \
    -keyalg RSA -keysize 2048 -validity 10000 -storepass picknote123 -keypass picknote123 \
    -dname "CN=PickNote, OU=Course Project, O=Sunshine University, L=Fuzhou, ST=Fujian, C=CN"
fi
JAVA_HOME="$JH_WIN" cmd //c "$SDK_WIN\\build-tools\\34.0.0\\apksigner.bat sign --ks picknote-debug.keystore --ks-key-alias picknote --ks-pass pass:picknote123 --key-pass pass:picknote123 --out build\\PickNote-v1.0.0.apk build\\aligned.apk"

echo "[7/7] 校验"
JAVA_HOME="$JH_WIN" cmd //c "$SDK_WIN\\build-tools\\34.0.0\\apksigner.bat verify --verbose build\\PickNote-v1.0.0.apk" 2>&1 | grep -E "Verifies|Verified using" | head -4
"$BT/aapt2.exe" dump badging build/PickNote-v1.0.0.apk | grep -E "^package:|^sdkVersion|^targetSdkVersion|^launchable-activity" | head -4
echo "构建完成：$BUILD/PickNote-v1.0.0.apk"

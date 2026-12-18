typeof globalThis!=='undefined'&&typeof globalThis.DOMException==='undefined'&&(globalThis.DOMException=function DOMException(){});

require('./common/runtime.js')
require('./common/vendor.js')
require('./common/main.js')
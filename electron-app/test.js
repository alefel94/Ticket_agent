const e = require('electron')
console.log('type:', typeof e)
console.log('keys:', typeof e === 'object' ? Object.keys(e).slice(0,5) : e)

const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('bdVst', {
  choose: kind => ipcRenderer.invoke('bd:vst:choose', kind),
  renderInstrument: (id, request) => ipcRenderer.invoke('bd:vst:instrument', id, request),
  render: (id, request) => ipcRenderer.invoke('bd:vst:render', id, request)
})

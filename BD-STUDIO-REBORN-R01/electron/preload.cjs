const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('bdVst', {
  choose: () => ipcRenderer.invoke('bd:vst:choose'),
  render: (id, request) => ipcRenderer.invoke('bd:vst:render', id, request)
})

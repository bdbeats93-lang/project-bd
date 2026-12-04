const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('bdVst', {
  scanInstalled: () => ipcRenderer.invoke('bd:vst:scan-installed'),
  choose: (kind, candidateId) => candidateId === undefined
    ? ipcRenderer.invoke('bd:vst:choose', kind)
    : ipcRenderer.invoke('bd:vst:choose', kind, candidateId),
  renderInstrument: (id, request) => ipcRenderer.invoke('bd:vst:instrument', id, request),
  render: (id, request) => ipcRenderer.invoke('bd:vst:render', id, request)
})
contextBridge.exposeInMainWorld('bdProjectFiles', {
  save: (name, project) => ipcRenderer.invoke('bd:project:save', name, project)
})

const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('bdVst', {
  scanInstalled: () => ipcRenderer.invoke('bd:vst:scan-installed'),
  choose: (kind, candidateId) => candidateId === undefined
    ? ipcRenderer.invoke('bd:vst:choose', kind)
    : ipcRenderer.invoke('bd:vst:choose', kind, candidateId),
  startLive: id => ipcRenderer.invoke('bd:vst:start-live',id),
  liveBlock: (id,events,reset) => ipcRenderer.invoke('bd:vst:live-block',id,events,reset),
  stopLive: id => ipcRenderer.invoke('bd:vst:stop-live',id),
  projectState: id => ipcRenderer.invoke('bd:vst:project-state',id),
  restoreProject: state => ipcRenderer.invoke('bd:vst:restore-project',state),
  loadPreset: id => ipcRenderer.invoke('bd:vst:load-preset',id),
  editorState: id => ipcRenderer.invoke('bd:vst:editor-state',id),
  openEditor: id => ipcRenderer.invoke('bd:vst:open-editor', id),
  renderInstrument: (id, request) => ipcRenderer.invoke('bd:vst:instrument', id, request),
  render: (id, request) => ipcRenderer.invoke('bd:vst:render', id, request)
})
contextBridge.exposeInMainWorld('bdProjectFiles', {
  save: (name, project) => ipcRenderer.invoke('bd:project:save', name, project),
  takeOpen: () => ipcRenderer.invoke('bd:project:take-open'),
  onOpen: listener => {
    const handle=()=>listener()
    ipcRenderer.on('bd:project:open-ready',handle)
    return ()=>ipcRenderer.removeListener('bd:project:open-ready',handle)
  }
})

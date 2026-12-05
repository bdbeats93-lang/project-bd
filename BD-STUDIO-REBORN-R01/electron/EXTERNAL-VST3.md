# BD STUDIO · efeitos VST3 externos (prévia desktop)

O site no Vercel roda no navegador e não carrega binários VST3. A edição desktop roda localmente e pode **renderizar um efeito VST3 externo num único clipe de áudio selecionado na Playlist**.

## macOS (a partir do projeto)

Com Node/npm e Python 3.12 instalados, abre o Terminal na pasta do projeto:

```sh
npm ci
python3.12 -m venv .venv-vst
.venv-vst/bin/python -m pip install 'pedalboard==0.9.26'
BD_STUDIO_PYTHON="$PWD/.venv-vst/bin/python" npm run desktop
```

É preciso um efeito VST3 instalado da mesma plataforma/arquitetura do Python (Apple Silicon ou Intel). O aplicativo não instala plug-ins ou licenças de terceiros. O caminho padrão no macOS é `/Library/Audio/Plug-Ins/VST3`; também podes navegar para `~/Library/Audio/Plug-Ins/VST3`.

1. Na Playlist, seleciona um clipe de áudio.
2. Clica **Choose VST3 effect**, escolhe o pacote **.vst3** e aprova a execução apenas se confiares no fornecedor.
3. Clica **Render as new take**. A nova tomada aparece na mesma posição e passa pelo mesmo canal do Mixer; a original fica guardada e silenciada. **Undo** restaura o estado anterior. O processamento lê apenas a região selecionada do ficheiro, antes dos ajustes de ganho, modo de esticamento e efeitos do Mixer.

Este modo de efeitos aceita efeitos com parâmetros padrão, mono/estéreo, até 180 segundos e 64 MiB. Não abre a interface do plug-in, não toca instrumentos MIDI ao vivo, não processa inserts ao vivo, e não carrega VST2, AU ou CLAP. Caudas de reverb/delay fora do fim do clipe não aumentam o seu comprimento. Um plug-in pode ser incompatível ou precisar de ativação no seu próprio aplicativo/DAW. O processamento BD STUDIO não faz uploads nem downloads; o binário de terceiros roda com os privilégios do teu utilizador e **não** está isolado a nível de segurança, pelo que o fornecedor do efeito tem de ser confiável.

Se faltar o Pedalboard, confirma que instalaste no mesmo Python definido em `BD_STUDIO_PYTHON`. O [Pedalboard](https://spotify.github.io/pedalboard/reference/pedalboard.html#pedalboard.VST3Plugin) é instalado separadamente. Biblioteca web, navegador e desktop têm armazenamento local separado; exporta e abre o ficheiro de projeto para mover trabalho entre instalações.

## Teste do host

```sh
node --test tests/external-vst.cjs
# Com um efeito de teste VST3 conhecido que altera o sinal nos valores padrão:
BD_STUDIO_PYTHON=/caminho/python BD_TEST_VST3=/caminho/Efeito.vst3 node --test tests/external-vst.cjs
```

Verificado no Linux x86_64 com Pedalboard 0.9.26 e o [CHOW Tape Model VST3 usado no teste do Pedalboard](https://github.com/spotify/pedalboard/tree/master/tests/plugins/effect/Linux/CHOWTapeModel.vst3), [GPLv3](https://github.com/jatinchowdhury18/AnalogTapeModel). O plug-in de teste não faz parte deste repositório, e o teste não substitui a validação do seletor nativo e reprodução na edição macOS.

## Instrumentos VST3 (renderização offline)

A partir de **TOOLS → External instruments…**, o desktop pode transformar as notas audíveis do Piano Roll ativo num novo clip estéreo (48 kHz). Seleciona o VST3 pelo seletor nativo, aprova apenas um binário que reconheces, escolhe a pista/barra e clica **Render to Playlist**. O áudio original ou MIDI não é substituído. Este fluxo usa o timbre que o instrumento carrega por defeito, sem editor, seleção de presets ou execução ao vivo. Renderiza até 16 beats de notas, com cauda de 0, 1,5 ou 4 segundos (som além da Playlist é cortado). Um plug-in que inicia sem timbre ou não esteja autorizado pode produzir silêncio; a aplicação não adiciona um clip silencioso.

Os instrumentos Waves Flow Motion, Surge XT, Vital e reFX NEXUS5 não são distribuídos com o programa. Os links no catálogo vão para as páginas oficiais; não instalamos nem ativamos licenças de terceiros. Para usar qualquer preset num host compatível, incluindo no navegador, exporta **Piano Roll MIDI**, produz o som no teu DAW desktop e importa o **WAV** na Playlist. A compatibilidade direta com um plug-in individual não é garantida.

### VST3 instalados no Mac

Em **TOOLS → External instruments… → Scan installed VST3**, o desktop lista os pacotes nas pastas VST3 do sistema e do utilizador. A procura não executa plug-ins; a seleção pede confirmação nativa. Se não aparecer, escolhe o ficheiro `.vst3` manualmente. Os resultados da pesquisa podem incluir efeitos; apenas um instrumento pode renderizar notas.

- **Render to Playlist** transforma o Piano Roll em áudio, preservando as notas.
- **Sample to Rack** grava uma nota C4 do timbre inicial e adiciona-a como canal Sampler tocável. Um sample não é um insert VST ao vivo; ao transpor, muda também a velocidade do áudio.
- No Mac de validação, OB-Xf produziu áudio. Decent Sampler abriu como instrumento, mas a instância padrão não trouxe um piano carregado e não devolveu áudio. Para usar uma biblioteca própria, carrega-a numa DAW com editor VST3, exporta um WAV e importa-o no BD Studio. A edição web não acede às pastas locais de plug-ins.

## Live instruments, editor windows, and project recall

The desktop workflow is **Tools → External instruments**. Scan and approve an installed instrument, then use **Open plug-in window** or **Load VST3 preset**. Close the editor before you enable live playback. Live playback currently goes to the global BD Keys Piano Roll and its Mixer insert. It works for key audition, Pattern and Song on that bus. It does not replace Rack instruments or the offline export engine.

A saved project records the approved plug-in name and up to 2 MiB of VST3 preset data. To use it after reopening, choose **Restore project VST3** and approve the native plug-in for that session. Opening a project never loads native code by itself. The project does not include third-party plug-ins or sound libraries; install these separately. A preset can refer to samples on the originating computer and can need its sample paths reconnected. Live mode supports one instrument at a time in this preview.

Large samplers may need time to initialize before live playback is ready. The DecentSampler 1.45 test edition warms its native instance before releasing the Play control and keeps its loaded library ready between Stop and Play. Packaging a public release requires separate platform validation and distribution signing; a local development disk image is not the public installer.


## Requested: dock the original instrument editor inside BD STUDIO

This is **not implemented**. On macOS, the current host starts an isolated Python/Pedalboard worker, whose `show_editor()` owns a separate native window. A WAV instrument has no editable VST3 UI. The external editor remains available while the new path is evaluated.

The first proof of concept is limited to OB-Xf on Apple Silicon. Attach the plug-in's original editor to a real Cocoa `NSView` in the BD STUDIO window using the VST3 hosting interfaces. The child process cannot attach to an Electron window by passing an `NSView*` address across processes. Use an explicit trusted desktop-only host boundary, keep the renderer sandbox and the user's per-session plug-in consent, and do not weaken library validation globally or load anything on project open. An embedded mockup, a screenshot, or another independent app window does not satisfy this requirement.

Acceptance: the original OB-Xf controls are visible and interactive inside BD STUDIO; the panel follows app show/hide, moves, focus, resize and HiDPI; close/reopen releases native UI resources; changing a control affects the same live instrument instance and saved preset; Stop does not leave stuck MIDI notes; and the signed local app still reopens without creating files inside its bundle. Test DecentSampler separately after OB-Xf.

References: [Pedalboard editor behavior](https://spotify.github.io/pedalboard/reference/pedalboard.html), [Steinberg IPlugView](https://steinbergmedia.github.io/vst3_doc/base/classSteinberg_1_1IPlugView.html) and [Electron native window handles](https://www.electronjs.org/docs/latest/api/browser-window/).

## Experimental Rack routing branch

In the desktop Browser, `Plugins → VST Lite → Open OB-Xf VST3` requests native trust once and adds a live VST3 channel, not a WAV. The Rack and Piano Roll reopen the instrument-management panel. You can change the instrument in that same channel, preserving the channel identity and its notes. The existing worker supports one live Rack instrument per project in this preview. PCM supplied by that worker goes through the Rack’s normal audio path; an offline export containing that channel is rejected rather than silently converted or dropped.

The original editor in this branch **still opens as a separate window**. The management panel is not the original editor. The regression test `tests/vst-rack-flow.py` uses an injected test desktop bridge to exercise Browser selection, switching and MIDI event delivery to the native boundary. It does not certify third-party audio or native window embedding; those need a real Mac test.

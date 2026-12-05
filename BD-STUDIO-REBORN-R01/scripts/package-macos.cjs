// Run from the app directory on a signing Mac. No unsigned release output.
const {spawnSync}=require('node:child_process')
const path=require('node:path')
const fs=require('node:fs')
if(process.platform!=='darwin')throw Error('Release packaging requires macOS and Apple signing tools.')
const identity=process.env.BD_MAC_SIGN_IDENTITY,profile=process.env.BD_MAC_NOTARY_PROFILE
if(!identity?.startsWith('Developer ID Application: ')||!profile)throw Error('Set BD_MAC_SIGN_IDENTITY and BD_MAC_NOTARY_PROFILE on the authorized signing Mac.')
const arch=process.arch==='arm64'?'arm64':'x64',cwd=path.resolve(__dirname,'..'),out='release-macos'
const bundle=path.join(out,'BD STUDIO-darwin-'+arch,'BD STUDIO.app')
const zip=path.join(out,'BD STUDIO-macOS-'+arch+'.zip'),pending=path.join(out,'notarization-input.zip')
const icon=path.join(cwd,'electron','inferno-project.icns')
const run=(program,args)=>{const r=spawnSync(program,args,{cwd,stdio:'inherit'});if(r.status!==0)throw Error(program+' failed. Do not distribute this build.')}
run('npm',['run','build'])
run('npm',['exec','--yes','--package=@electron/packager@19.0.1','--','electron-packager','.','BD STUDIO',
 '--platform=darwin','--arch='+arch,'--app-bundle-id=studio.bdbeats.bdstudio','--extend-info=electron/macos-documents.plist',
 '--ignore=^/(public|tests|scripts|release-macos)(/|$)','--icon='+icon,'--extra-resource='+icon,
 '--osx-sign.identity='+identity,'--out='+out,'--overwrite','--no-asar'])
if(fs.existsSync(path.join(cwd,zip)))fs.unlinkSync(path.join(cwd,zip))
try {
 run('ditto',['-c','-k','--keepParent',bundle,pending])
 run('xcrun',['notarytool','submit',pending,'--keychain-profile',profile,'--wait'])
 run('xcrun',['stapler','staple',bundle])
 run('codesign',['--verify','--deep','--strict',bundle])
 run('spctl',['--assess','--type','execute',bundle])
 run('ditto',['-c','-k','--keepParent',bundle,zip])
} finally {fs.rmSync(path.join(cwd,pending),{force:true})}

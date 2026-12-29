// An Intel build of Node can launch the Intel slice of universal Chrome on
// Apple silicon. Keep browser checks representative of opening the file in
// Finder, without changing the user's browser installation or preferences.
import {chromium} from 'playwright'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {existsSync} from 'node:fs'

export function launchChrome(options={}){
  const channel=process.env.TOUR_BROWSER||'chrome'
  const native=channel==='chrome'&&process.platform==='darwin'&&process.arch==='x64'&&
    existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')&&
    spawnSync('/usr/sbin/sysctl',['-n','hw.optional.arm64'],{encoding:'utf8'}).stdout?.trim()==='1'
  const browser=native?{executablePath:fileURLToPath(new URL('./chrome-arm64.sh',import.meta.url))}:{channel}
  return chromium.launch({...browser,headless:true,...options})
}

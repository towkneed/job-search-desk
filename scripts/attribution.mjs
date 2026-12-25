import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
const root=fileURLToPath(new URL('../',import.meta.url))
const credits=[
  '**Toney Biegalski** led product design, requirements, architectural direction, acceptance testing and release decisions.',
  '**Sol (OpenAI ChatGPT)** contributed architectural recommendations, generated the implementation code, helped diagnose defects, and drafted tests and documentation.'
]
for(const file of ['README.md','AUTHORS.md']){
  const body=readFileSync(join(root,file),'utf8').replace(/\r\n/g,'\n')
  for(const line of credits){
    if(body.split(line).length!==2||!body.split('\n\n').includes(line)){
      throw Error(file+' must contain the original standalone credit exactly once for '+line.split('**')[1])
    }
  }
}
console.log('Verified both project credits in README.md and AUTHORS.md.')

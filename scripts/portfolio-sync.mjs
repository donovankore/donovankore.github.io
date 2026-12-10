import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import process from 'node:process';

const root=process.cwd();
const registryPath=path.join(root,'content','projects.json');
const reportDirectory=path.join(root,'reports');
const cacheDirectory=path.join(root,'.portfolio-cache','readmes');
const owner='donovankore';
const token=process.env.GH_TOKEN||process.env.GITHUB_TOKEN;
const headers={'Accept':'application/vnd.github+json','User-Agent':'donovan-kore-portfolio-sync','X-GitHub-Api-Version':'2022-11-28',...(token?{'Authorization':`Bearer ${token}`}:{})};
const registry=JSON.parse(await readFile(registryPath,'utf8'));
const duplicateSlugs=registry.map(project=>project.slug).filter((slug,index,all)=>all.indexOf(slug)!==index);
if(duplicateSlugs.length)throw new Error(`Duplicate project slugs: ${duplicateSlugs.join(', ')}`);
await mkdir(reportDirectory,{recursive:true});
await mkdir(cacheDirectory,{recursive:true});
const fetchJson=async url=>{const response=await fetch(url,{headers});if(!response.ok)throw new Error(`${response.status} ${response.statusText}: ${url}`);return response.json()};
const fetchText=async url=>{const response=await fetch(url,{headers:{...headers,Accept:'application/vnd.github.raw+json'}});if(!response.ok)throw new Error(`${response.status} ${response.statusText}: ${url}`);return response.text()};
let repositories=[];
let networkError=null;
try{repositories=await fetchJson(`https://api.github.com/users/${owner}/repos?per_page=100&type=public&sort=updated`)}catch(error){networkError=String(error)}
const registeredByRepository=new Map(registry.map(project=>[project.repository.toLowerCase(),project]));
const publicCandidates=repositories.filter(repository=>!repository.archived&&!repository.fork&&repository.name.toLowerCase()!==owner);
const represented=[];
const changed=[];
const discovered=[];
for(const repository of publicCandidates){
  const fullName=repository.full_name;
  const project=registeredByRepository.get(fullName.toLowerCase());
  if(!project){discovered.push({repository:fullName,url:repository.html_url,reason:'Public non-fork repository requires editorial eligibility review'});continue}
  const commit=await fetchJson(`https://api.github.com/repos/${fullName}/commits/${repository.default_branch}`);
  const readme=await fetchText(`https://api.github.com/repos/${fullName}/readme`);
  const readmeHash=createHash('sha256').update(readme).digest('hex');
  await writeFile(path.join(cacheDirectory,`${repository.name}.md`),readme);
  const record={slug:project.slug,repository:fullName,registeredRef:project.sourceRef,currentRef:commit.sha,readmeSha256:readmeHash,updatedAt:repository.updated_at};
  represented.push(record);
  if(project.sourceRef!==commit.sha)changed.push(record);
}
const registeredRepositories=new Set(represented.map(item=>item.repository.toLowerCase()));
const missing=registry.filter(project=>!registeredRepositories.has(project.repository.toLowerCase())).map(project=>({slug:project.slug,repository:project.repository,reason:networkError?'GitHub inventory unavailable':'Registered repository not returned by the public inventory'}));
const report={generatedAt:new Date().toISOString(),mode:networkError?'offline-validation':'public-github-sync',owner,summary:{eligibleRegistered:registry.length,represented:represented.length,changed:changed.length,newCandidates:discovered.length,missing:missing.length},changed,newCandidates:discovered,missing,represented,excluded:[{repository:'donovankore/donovankore',reason:'GitHub profile repository'},{repository:'donovankore/regis-ai-agent',reason:'Private repository; never considered by public synchronization'}],networkError};
await writeFile(path.join(reportDirectory,'portfolio-sync-report.json'),JSON.stringify(report,null,2)+'\n');
console.log(`Portfolio sync: ${report.summary.represented}/${report.summary.eligibleRegistered} registered projects represented.`);
console.log(`Changed: ${report.summary.changed}; new public candidates: ${report.summary.newCandidates}; missing: ${report.summary.missing}.`);
console.log('Curated content was not overwritten. Review reports/portfolio-sync-report.json before updating sourceRef or case-study copy.');
if(networkError)console.warn(`GitHub request unavailable: ${networkError}`);

import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

// Structural checks only: no license acceptance, vulnerability audit or installation.
export function validateMetadata(expected, records) {
  const issues=[];
  for(const [name,version] of Object.entries(expected)){
    const row=records[name];
    if(!row||typeof row!=="object"){issues.push(`${name}: missing metadata`);continue;}
    if(row.name!==name||row.version!==version)issues.push(`${name}: name/version mismatch`);
    if(typeof row.license!=="string"||!row.license.trim())issues.push(`${name}: missing license`);
    if(typeof row.dist?.integrity!=="string"||!/^sha512-[A-Za-z0-9+/]+={0,2}$/.test(row.dist.integrity))issues.push(`${name}: missing SHA-512 integrity`);
    if(typeof row.deprecated==="string"&&row.deprecated.trim())issues.push(`${name}: deprecated`);
  }
  const versions=new Set(Object.entries(expected).filter(([n])=>n==="remotion"||n.startsWith("@remotion/")).map(([,v])=>v));
  if(versions.size>1)issues.push("Remotion versions must match");
  return issues;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length !== 4) throw new Error('Usage: node scripts/check-package-metadata.mjs <expected.json> <metadata.json>');
    const expected = JSON.parse(readFileSync(process.argv[2], 'utf8'));
    const records = JSON.parse(readFileSync(process.argv[3], 'utf8'));
    if (!expected || typeof expected !== 'object' || Array.isArray(expected) || !Object.keys(expected).length || Object.values(expected).some(v => typeof v !== 'string' || !/^\d+\.\d+\.\d+$/.test(v))) throw new Error('Expected nonempty exact-version map');
    if (!records || typeof records !== 'object' || Array.isArray(records)) throw new Error('Expected metadata object');
    const issues = validateMetadata(expected, records);
    console.log(JSON.stringify({ structuralCheck: issues.length ? 'failed' : 'passed', issues, licenseAccepted: false, vulnerabilitiesChecked: false, installationVerified: false }, null, 2));
    process.exitCode = issues.length ? 1 : 0;
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}

// Wires getServicesViaRestDebug into nokosApi so we can see what shape is returned
import fs from 'node:fs'

const path = 'src/features/nokos/lib/nokos-api.ts'
let src = fs.readFileSync(path, 'utf8')

const target = `  getServices: (country: string): Promise<Array<{ value: string; label: string; icon: string; operators: any[]; totalStock: number }>> =>
    getServicesViaRest(country),`

const replacement = `  getServices: (country: string): Promise<Array<{ value: string; label: string; icon: string; operators: any[]; totalStock: number }>> =>
    getServicesViaRestDebug(country),`

if (!src.includes(target)) {
  console.error('TARGET NOT FOUND')
  process.exit(1)
}
src = src.replace(target, replacement)
fs.writeFileSync(path, src)
console.log('OK: getServices wired to getServicesViaRestDebug')
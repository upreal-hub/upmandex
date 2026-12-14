/** Instance-local counters; never retain SQL, parameters, errors or identities. */
const counters={queries:0,slowQueries:0,totalMs:0,maxMs:0,errors:0};
export function recordDbQuery(ms:number){counters.queries++;counters.totalMs+=ms;counters.maxMs=Math.max(counters.maxMs,ms);if(ms>=500)counters.slowQueries++;}
export function recordDbError(){counters.errors++;}
const integrationErrors={cloudUpman:0,streamProfile:0,streamCard:0,obsCatalogue:0,pulls:0,publication:0};
export function recordIntegrationError(service:keyof typeof integrationErrors){integrationErrors[service]++;}
export function databaseHealth(){return {...counters,integrationErrors:{...integrationErrors},scope:"current runtime instance",slowThresholdMs:500};}

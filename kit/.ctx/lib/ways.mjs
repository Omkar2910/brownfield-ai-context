// Which library or technique the code uses for a purpose, how often, and where. From this the patterns list is drafted, and a new library beside an old one is noticed.
import path from 'node:path';
import { isTest, git } from './repo.mjs';
import { tbl } from './pages.mjs';

const B = path.posix;
// Purpose, technology, and for each way: its name, how it looks in the code, how the library is called in a build file.
export const PURPOSES = [
  ['Excel files', 'java', [['FastExcel', /\borg\.dhatim\.fastexcel|\bcn\.idev\.excel/, /fastexcel/], ['Apache POI', /\borg\.apache\.poi\b/, /org\.apache\.poi/], ['JExcelApi', /\bjxl\./, /jexcelapi|\bjxl\b/], ['EasyExcel', /com\.alibaba\.excel/, /easyexcel/], ['JasperReports', /net\.sf\.jasperreports/, /jasperreports/]]],
  ['Excel files', 'web', [['SheetJS', /from ['"]xlsx|require\(['"]xlsx/, /^xlsx$/], ['ExcelJS', /['"]exceljs['"]/, /^exceljs$/]]],
  ['Excel files', '.net', [['ClosedXML', /using ClosedXML/, /ClosedXML/], ['EPPlus', /using OfficeOpenXml/, /EPPlus/], ['NPOI', /using NPOI/, /NPOI/]]],
  ['CSV files', 'java', [['OpenCSV', /com\.opencsv/, /opencsv/], ['Commons CSV', /org\.apache\.commons\.csv/, /commons-csv/], ['Jackson CSV', /jackson\.dataformat\.csv/, /jackson-dataformat-csv/]]],
  ['CSV files', 'web', [['Papa Parse', /['"](?:ngx-)?papaparse['"]/, /papaparse/], ['csv-parse', /['"]csv-/, /^csv-/]]],
  ['PDF files', 'java', [['OpenPDF or iText 2', /com\.lowagie/, /openpdf|com\.lowagie/], ['iText', /com\.itextpdf/, /itextpdf|itext7/], ['PDFBox', /org\.apache\.pdfbox/, /pdfbox/], ['Flying Saucer', /org\.xhtmlrenderer/, /flying-saucer/]]],
  ['PDF files', 'web', [['jsPDF', /['"]jspdf['"]/, /^jspdf$/], ['pdfmake', /['"]pdfmake/, /^pdfmake$/]]],
  ['Calls to other systems', 'java', [['Feign', /@FeignClient|\bfeign\./, /feign/], ['RestTemplate', /\bRestTemplate\b/, null], ['WebClient', /\bWebClient\b/, /webflux/], ['RestClient', /\bRestClient\b/, null], ['OkHttp', /\bokhttp3\./, /okhttp/], ['Retrofit', /\bretrofit2\./, /retrofit/], ['Apache HttpClient', /org\.apache\.(?:http|hc)\./, /httpclient/], ['java.net.http', /java\.net\.http\./, null]]],
  ['Calls to other systems', 'web', [['axios', /from ['"]axios|require\(['"]axios/, /^axios$/], ['fetch', /(?:\breturn|\bawait|=)\s*fetch\(|\bfetch\([^)]*\)\s*\.then/, null], ['Angular HttpClient', /@angular\/common\/http/, null], ['old Angular Http', /from ['"]@angular\/http['"]/, /^@angular\/http$/], ['React Query', /@tanstack\/react-query|from ['"]react-query/, /react-query/]]],
  ['Calls to other systems', '.net', [['HttpClient', /\bHttpClient\b|IHttpClientFactory/, null], ['Refit', /using Refit/, /^Refit/], ['RestSharp', /using RestSharp/, /^RestSharp/]]],
  ['JSON', 'java', [['Jackson', /com\.fasterxml\.jackson|\btools\.jackson/, /jackson-databind/], ['Gson', /com\.google\.gson/, /\bgson\b/], ['org.json', /\borg\.json\./, /org\.json:json/]]],
  ['JSON', '.net', [['System.Text.Json', /System\.Text\.Json/, null], ['Newtonsoft.Json', /Newtonsoft\.Json/, /Newtonsoft\.Json/]]],
  ['Dates and times', 'java', [['java.time', /\bjava\.time\./, null], ['java.util.Date', /\bjava\.util\.(?:Date|Calendar)\b/, null], ['Joda-Time', /org\.joda\.time/, /joda-time/]]],
  ['Dates and times', 'web', [['moment', /['"]moment['"/]/, /^moment$/], ['date-fns', /['"]date-fns/, /^date-fns$/], ['Day.js', /['"]dayjs/, /^dayjs$/], ['Luxon', /['"]luxon['"]/, /^luxon$/]]],
  ['Between API and database types', 'java', [['MapStruct', /org\.mapstruct/, /mapstruct/], ['ModelMapper', /org\.modelmapper/, /modelmapper/], ['own mapper classes', /\bclass\s+\w+Mapper\b/, null]]],
  ['Database access', 'java', [['Spring Data JPA', /extends\s+(?:Jpa|Crud|PagingAndSorting)Repository/, /data-jpa/], ['JdbcTemplate', /\b(?:Named(?:Parameter)?)?JdbcTemplate\b/, null], ['MyBatis', /org\.apache\.ibatis|org\.mybatis/, /mybatis/], ['jOOQ', /org\.jooq/, /jooq/], ['Querydsl', /com\.querydsl/, /querydsl/], ['EntityManager', /\bEntityManager\b/, null]]],
  ['Database access', '.net', [['Entity Framework', /\bDbContext\b/, /EntityFrameworkCore/], ['Dapper', /using Dapper/, /^Dapper/]]],
  ['Checks of the input', 'java', [['Bean Validation', /(?:javax|jakarta)\.validation/, /validation-api|starter-validation/], ['checks in the code', /\bValidatorBuilder\b|\bvalidate\w*\s*\(/, null]]],
  ['Checks of the input', '.net', [['FluentValidation', /using FluentValidation/, /FluentValidation/], ['DataAnnotations', /ComponentModel\.DataAnnotations/, null]]],
  ['Forms', 'web', [['reactive forms', /\bFormGroup\b|\bFormBuilder\b/, null], ['ngModel', /\[\(ngModel\)\]/, null], ['React Hook Form', /react-hook-form/, /react-hook-form/], ['Formik', /['"]formik['"]/, /^formik$/]]],
  ['Shared state', 'web', [['NgRx', /@ngrx\//, /^@ngrx\/store$/], ['Redux Toolkit', /@reduxjs\/toolkit/, /@reduxjs\/toolkit/], ['Redux', /from ['"](?:react-)?redux['"]/, /^redux$/], ['Zustand', /['"]zustand/, /^zustand$/], ['MobX', /['"]mobx/, /^mobx$/], ['Signals', /\bsignal\(/, null]]],
  ['Dialogs', 'web', [['Angular Material dialog', /MatDialog\b|MdDialog\b/, null], ['Covalent dialog', /TdDialogService/, null], ['SweetAlert', /sweetalert/, /sweetalert/], ['Bootstrap modal', /BsModalService|NgbModal/, /ngx-bootstrap|ng-bootstrap/]]],
  ['Charts', 'web', [['Chart.js', /['"]chart\.js/, /^chart\.js$/], ['Highcharts', /['"]highcharts/, /^highcharts$/], ['D3', /from ['"]d3/, /^d3$/], ['ECharts', /['"]echarts/, /^echarts$/], ['Recharts', /['"]recharts/, /^recharts$/]]],
  ['Log lines', 'java', [['SLF4J', /org\.slf4j|@Slf4j/, null], ['Log4j', /org\.apache\.(?:log4j|logging\.log4j)/, /log4j/], ['java.util.logging', /java\.util\.logging/, null], ['System.out', /System\.out\.print/, null]]],
  ['Passing in dependencies', 'java', [['constructor', /@Autowired\s*\n?\s*(?:public\s+)?\w+\s*\(|@RequiredArgsConstructor/, null], ['field', /@Autowired\s*\n?\s*(?:private|protected)\s+[^(]*;/, null]]],
  ['Tests', 'java', [['JUnit 5', /org\.junit\.jupiter/, /junit-jupiter/], ['JUnit 4', /import org\.junit\.(?!jupiter)/, /^junit:junit$/], ['TestNG', /org\.testng/, /testng/]]],
  ['Tests', 'web', [['Jasmine', /\bjasmine\b/, /^jasmine/], ['Jest', /@jest|\bjest\./, /^jest$/], ['Vitest', /['"]vitest/, /^vitest$/], ['Testing Library', /@testing-library/, /@testing-library/]]],
];
const TECH = { java: /\.(java|kt|groovy|scala)$/, web: /\.([jt]sx?|vue|svelte|html)$/, '.net': /\.cs$/ }, NAME = { java: 'Java', web: 'web', '.net': '.NET' };
// The technologies of a repository, for rows of the shared list that do not concern it.
export const techs = (files) => Object.keys(TECH).filter((t) => files.filter((f) => TECH[t].test(f)).length > 2);
export function concerns(row, mine) { const s = (row || '').toLowerCase(); if (!s || /^(all|any)/.test(s)) return true; const named = [['java', /\bjava\b(?!script)|kotlin|spring/], ['web', /web|angular|react|vue|typescript|javascript|browser/], ['.net', /\.net|c#|asp/]].filter(([, re]) => re.test(s)).map((x) => x[0]); return !named.length || named.some((x) => mine.includes(x)); }

// Words that people use for a purpose and that no library name contains. They bring the row up for a request.
const SAYS = { 'Excel files': 'spreadsheet, xlsx, export, download', 'CSV files': 'export, import, download', 'PDF files': 'print, statement, letter, download', 'Calls to other systems': 'client, integration, REST, HTTP', 'Dates and times': 'date, timezone, deadline', 'Checks of the input': 'validation, mandatory, required, format', 'Dialogs': 'popup, confirm, modal', 'Charts': 'graph, dashboard, diagram', 'Forms': 'input, form, edit', 'Log lines': 'logging, trace', 'Tests': 'unit test, integration test', 'Database access': 'query, repository, SQL', 'Between API and database types': 'mapping, convert, DTO' };
export function ways(all, text) {
  const out = [];
  for (const [what, tech, l] of PURPOSES) {
    const files = all.filter((f) => TECH[tech].test(f) && !/\.min\.js$|(^|\/)(static|vendor)\//.test(f) && (what === 'Tests') === isTest(f)); if (!files.length) continue;
    const got = l.map(([n, re]) => ({ n, fs: files.filter((f) => re.test(text(f))) })).filter((x) => x.fs.length > (x.n === 'System.out' ? 4 : 0)); if (got.length) out.push({ what, tech: NAME[tech], got });
  }
  return out;
}
// A draft for people, over all applications that are open: [name, folder, ways]. The newest use matters more than the most common one, so both are shown and nobody decides alone.
export function draft(apps) {
  const by = new Map(), last = (root, fs) => git(root, ['log', '-1', '--format=%as', '--', ...fs.slice(0, 200)]).trim();
  for (const [name, root, list] of apps) for (const w of list) { const k = `${w.what}\0${w.tech}`, g = by.get(k) || by.set(k, new Map()).get(k); for (const x of w.got) (g.get(x.n) || g.set(x.n, []).get(x.n)).push({ name, n: x.fs.length, last: last(root, x.fs), ex: [...x.fs].sort((a, b) => a.length - b.length)[0] }); }
  return [...by].map(([k, g]) => { const [what, tech] = k.split('\0'), l = [...g].map(([n, u]) => ({ n, u, all: u.reduce((a, x) => a + x.n, 0) })).sort((a, b) => b.all - a.all), few = (u) => `${u.slice(0, 4).map((x) => `${x.name} ${x.n}`).join(', ')}${u.length > 4 ? ` and ${u.length - 4} more` : ''}`, top = l[0].u.sort((a, b) => (a.last < b.last ? 1 : -1))[0];
    return [what, tech, SAYS[what] || '', l.map((x) => `${x.n} (files: ${few(x.u)}; last changed ${x.u.map((y) => y.last).sort().at(-1) || 'never committed'})`).join('; '), `${top.name}: ${B.basename(top.ex)}`, l.length > 1 ? 'ask: which one for new code?' : 'one way']; });
}
export const draftTable = (rows) => tbl(['For', 'Technology', 'Words', 'Found', 'Example', 'Clear?'], rows);

// Libraries that a change adds, and what is there already for the same purpose.
export function added(libsNow, libsBefore, patterns = []) {
  const was = new Set(libsBefore.map((l) => l[0])), out = []; if (!libsBefore.length) return out;
  const of = (n) => PURPOSES.flatMap(([what, , l]) => l.filter((x) => x[2]?.test(n)).map((x) => [what, x[0]]));
  for (const [n, , f] of libsNow) {
    if (was.has(n)) continue; const p = of(n), old = p.flatMap(([what, way]) => libsBefore.flatMap((l) => of(l[0]).filter(([a, b]) => a === what && b !== way).map(([a, b]) => `${b} for "${a}"`))), rule = patterns.filter((e) => { const s = `${e.cells.For} ${e.cells.Use} ${e.cells.Not || ''}`.toLowerCase(), short = n.split(/[:/]/).pop().toLowerCase(); return p.some(([what, way]) => e.cells.For.toLowerCase() === what.toLowerCase() || s.includes(way.toLowerCase())) || (short.length > 3 && s.includes(short)); });
    const agreed = rule.find((e) => p.some(([, way]) => (e.cells.Use || '').toLowerCase().includes(way.toLowerCase())) || (e.cells.Use || '').toLowerCase().includes(n.split(/[:/]/).pop().toLowerCase()));
    out.push({ name: n, file: f, must: !agreed && (old.length > 0 || rule.length > 0), msg: agreed ? `New library ${n}: it is the way agreed in ${agreed.id}` : rule.length ? `New library ${n}, but the patterns list says for "${rule[0].cells.For}": ${rule[0].cells.Use} (${rule[0].id}). Use that, or a person agrees to the new one` : old.length ? `New library ${n}, but this application already has ${[...new Set(old)].join(' and ')}. Use what is there, or a person agrees to the new one` : `New library ${n}: say in "done" why it is needed` });
  }
  return out;
}

// What the code seems to hold and the pages do not. The program knows the usual ways to write an endpoint, a table or a screen, not all of them.
// So it counts the signs a second time, more loosely: a file with signs and without a row is named. A missing row must never read as "there is none".
import path from 'node:path';
import { isCode } from './repo.mjs';
import { MAX } from './index.mjs';

const B = path.posix, base = (f) => B.basename(f), BACK = /\.(java|kt|kts|scala|groovy|cs|vb|py)$/, WEB = /\.([cm]?[jt]sx?|vue|svelte)$/;
const OTHER = { '.go': 'Go', '.rb': 'Ruby', '.php': 'PHP', '.cbl': 'COBOL', '.cob': 'COBOL', '.rs': 'Rust', '.vb': 'Visual Basic', '.asp': 'ASP', '.swift': 'Swift', '.dart': 'Dart', '.groovy': 'Groovy', '.pl': 'Perl', '.c': 'C', '.cpp': 'C++', '.ex': 'Elixir', '.clj': 'Clojure', '.fs': 'F#', '.pas': 'Delphi', '.p': 'Progress', '.abap': 'ABAP' };
const VERB = '(?:get|post|put|delete|patch|all)', norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/(ies|y|es|s|entity|model|record)$/, '');
const ON_CLASS = /@(?:\w+\.)*(?:Controller|RestController|Path|WebServlet|WebService|Endpoint|Resolver)\b/, NO_CLASS = /\b(?:abstract\s+(?:partial\s+)?class|interface)\s|ControllerAdvice/;
const HTTP = { back: /RestTemplate|WebClient|RestClient|HttpClient|OkHttp|Retrofit|HttpURLConnection|HttpPost\b|HttpGet\b|IHttpClientFactory|Refit|\brequests\b|\bhttpx\b|aiohttp|urllib/, web: /HttpClient\b|\baxios\b|\bfetch\s*\(|\bsuperagent\s*\.|\$http\b|['"]got['"]|['"]ky['"]/ };

// A client made by a tool: client.get<A, B>({ url: '/orders' })
const CLIENT = /\.(?:get|post|put|delete|patch)\s*(?:<[^()]*>)?\(\{[\s\S]{0,300}?\burl\s*:\s*['"`]\//;

const SERVER = /\b(express|fastify|koa|hapi|hono|restify|nestjs)\b/i;

// Signs in the text of one file, how many of them, and whether a file without a row is certain (true) or only likely by its name.
const count = (s, re) => (s.match(re) || []).length;
const SIGNS = {
  Endpoints(f, s) {
    if (WEB.test(f)) return /(^|\/)(?:src\/)?(pages\/api\/|app\/.*\/route\.[jt]s$)|\+server\.[jt]s$/.test(f) ? 1 : (/@(Controller|JsonController|Resolver)\b/.test(s) ? count(s, /^\s*@(Get|Post|Put|Delete|Patch|All|Head|Options)\s*\(/gm) : 0) + count(s, new RegExp(`\\b(?:app|\\w*[rR]outer|server|fastify|api|routes?)\\s*\\.\\s*(?:${VERB}|route)\\s*\\(\\s*['"\`{/]`, 'g')) * (/\b(express|fastify|koa|hapi|hono|restify)\b/i.test(s) ? 1 : 0) + count(s, /\b(?:public|protected)Procedure\b/g);
    if (/\.cs$/.test(f)) return count(s, /\.\s*Map(Get|Post|Put|Delete|Patch|Methods|Hub|GrpcService)\s*[<(]/g) + count(s, /\[Http(Get|Post|Put|Delete|Patch)\b/g) + count(s, /:\s*Endpoint(WithoutRequest)?\s*</g);
    if (/\.py$/.test(f)) return count(s, new RegExp(`^\\s*@\\w+(?:\\.\\w+)*\\.(?:${VERB}|route|websocket)\\(`, 'gm')) + count(s, /\b(?:(?:re_)?path|url)\(\s*r?['"]/g) * (/urlpatterns/.test(s) ? 1 : 0) + count(s, /add_(?:url_rule|api_route|resource)\(|\((?:\w+\.)?(?:APIView|\w*ViewSet)\)/g);
    if (/\.(java|kt|scala|groovy)$/.test(f)) return /@(FeignClient|HttpExchange|RegisterRestClient|Client)\b/.test(s) ? 0 : count(s, /@(?:Get|Post|Put|Delete|Patch|Request)Mapping\b/g) - (/@RequestMapping\b[\s\S]{0,400}?\b(class|interface)\s/.test(s) ? 1 : 0) + (ON_CLASS.test(s) ? count(s, /^\s*@(GET|POST|PUT|DELETE|PATCH|Get|Post|Put|Delete|Patch)\b/gm) : 0) + count(s, /extends\s+(?:\w*HttpServlet|ActionSupport|DispatchAction)\b|@WebServlet\b|@WebService\b(?![^{]*\binterface\b)|RouterFunctions?\s*[.<]|\bcoRouter\s*\{|\brouting\s*\{|Javalin\s*\./g);
    return 0;
  },
  Tables(f, s) {
    if (/\.xml$/.test(f)) return count(s, /<entity-mappings\b/g); if (/\.(vm|ftl)$/.test(f)) return count(s, /\bcreate\s+table\b/gi);
    if (/\.prisma$/.test(f)) return count(s, /^model\s+\w+/gm);
    if (WEB.test(f)) return count(s, /^\s*@Entity\s*\(|\b(?:pg|mysql|sqlite)Table\s*\(|sequelize\.define\s*\(|new\s+(?:mongoose\.)?Schema\s*[<(]|SchemaFactory\.createForClass|extends\s+Model\s*[<{]|\bcreateTable\s*\(|defineTable\s*\(/gm);
    if (/\.cs$/.test(f)) return count(s, /\bDbSet<\w+>\s+\w+/g) + count(s, /IEntityTypeConfiguration<\w+>/g) + count(s, /\bCreateTable\s*\(/g);
    if (/\.py$/.test(f)) return count(s, /\(\s*(?:models\.Model|db\.Model|Base)\s*\)|\btable\s*=\s*True\s*\)|__tablename__|op\.create_table\(|=\s*models\.(?:\w+Field|ForeignKey)\(/g);
    return /\.(java|kt|scala|groovy)$/.test(f) ? count(s, /^\s*@(?:Entity|Table|Document|MappedEntity)\b/gm) + count(s, /\bobject\s+\w+\s*:\s*\w*Table\b/g) : 0;
  },
  Screens(f, s) {
    if (/\.(jsp|razor|xhtml|aspx|ftl|vm|cshtml|xaml|twig|erb|hbs|mustache|blade\.php)$/i.test(f)) return /\bcreate\s+table\b|\balter\s+table\b/i.test(s) || /(^|\/)(_\w+|fragments?|includes?|partials?|layouts?|shared|tags|common|email\w*|mail\w*)([./]|$)/i.test(f) ? 0 : /\.razor$/.test(f) ? count(s, /^@page\b/gm) : 1;
    if (/\.html$/.test(f)) return /(^|\/)templates\//.test(f) && /\sth:\w+=/.test(s) && !/(fragments?|layouts?|mail)\b/i.test(f) ? 1 : 0;
    if (/\.cs$/.test(f)) return count(s, /\bclass\s+\w+\s*:\s*(?:Form|Window|ContentPage|UserControl)\b/g); if (/\.(java|kt)$/.test(f)) return count(s, /\bextends\s+(?:JFrame|AppCompatActivity|Activity|Fragment|VerticalLayout)\b|@Composable\b/g);
    return WEB.test(f) ? count(s, /\bRouterModule\s*\.\s*for(?:Root|Child)\s*\(\s*\[|:\s*Routes\s*=\s*\[|\bcreate(?:Browser|Hash|Memory)?Router\s*\(|<Route\s|\buseRoutes\s*\(|new\s+(?:Vue)?Router\s*\(\s*\{|\$(?:route|state)Provider\b|createFileRoute\s*\(/g) : 0;
  },
  Calls(f, s) {
    if (/\.(razor|cshtml)$/.test(f)) return count(s, /\b\w*(?:[hH]ttp|[cC]lient)\w*\s*\.\s*(?:Get|Post|Put|Delete|Patch|Send)\w*\s*[<(]/g);
    // An own helper with an address in it: requests.get('/orders')
    if (WEB.test(f) && !SERVER.test(s) && !HTTP.web.test(s)) { const n = count(s, /\b\w+\s*\.\s*(?:get|post|put|patch|del|delete|query)\s*(?:<[^()]*>)?\(\s*['"`]\/?[a-z]+\//g) + (/superagent|\brequests?\b/i.test(s) ? count(s, /\brequests?\s*\.\s*(?:get|post|put|patch|del|delete)\s*\(\s*['"`]\//gi) : 0); if (n) return n; }
    if (WEB.test(f)) return count(s, /\bmethod\s*:\s*['"](?:GET|POST|PUT|DELETE|PATCH)['"]\s*,\s*url\s*:/g) || HTTP.web.test(s) || CLIENT.test(s) ? count(s, /\bmethod\s*:\s*['"](?:GET|POST|PUT|DELETE|PATCH)['"]\s*,\s*url\s*:/g) + count(s, new RegExp(`(?:\\b\\w*[hH]ttp\\w*|\\bsuperagent|\\brequests?|\\baxios\\w*|\\$http)\\s*\\.\\s*(?:${VERB}|del|request)\\s*[<(]|\\bfetch\\s*\\(|\\b(?:axios|got|ky|\\$http)\\s*\\(`, 'g')) + (CLIENT.test(s) ? count(s, /\burl\s*:\s*['"`]\//g) : 0) : 0;
    return BACK.test(f) && HTTP.back.test(s) ? count(s, /\b\w*(?:[tT]emplate|[cC]lient|[hH]ttp)\w*\s*\.\s*(?:get|post|put|delete|patch|send|exchange|execute|method|newCall)\w*\s*[<(]|\.(?:uri|baseUrl)\s*\(|\bopenConnection\s*\(|\b(?:requests|httpx)\.\w+\(|new\s+Http(?:Request|Get|Post)\w*\s*\(/gi) : 0;
  },
  Events(f, s) {
    if (!BACK.test(f) && !WEB.test(f)) return 0;
    return count(s, /@(?:EventPattern|MessagePattern|SqsListener|StreamListener|Incoming|Outgoing|JmsListener|KafkaListener|RabbitListener|ServiceActivator)\b|\bIConsumer<|\bIHandleMessages<|ServiceBus(?:Processor|Sender|Trigger)\b|\bbasic(?:Publish|Consume)\s*\(|\bBasic(?:Publish|Consume)\w*\s*\(|\bsendToQueue\s*\(|\bkafka\w*\s*\.\s*(?:consumer|producer)\s*\(|new\s+Kafka(?:Consumer|Producer)\b/g);
  },
};
const NAMED = {
  Endpoints: (f, n, s) => BACK.test(f) && /(Controller|Resource|Endpoints?|Servlet|ActionBean)$/.test(n) || /(^|\/)(controllers?|routes|endpoints)\/[^/]+\.(java|kt|cs|py|scala)$/i.test(f) || /\.(controller|routes?)\.[jt]s$/.test(f) && !/component|loadChildren|\bRoutes\b|ngInject|\$scope|\$http|\$state|\bangular\b/i.test(s),
  Tables: (f, n) => /\.entity\.[jt]s$/.test(f) || BACK.test(f) && (/Entity$/.test(n) || /(^|\/)entities\/[^/]+$/i.test(f)),
  Screens: (f, n) => WEB.test(f) && /(Page|Screen|View)$/.test(n), Calls: () => false, Events: () => false,
};
export const WHERE = { Endpoints: 'api.md', Access: 'security.md', Addresses: 'api.md', Calls: 'api.md', Tables: 'data.md', Screens: 'screens.md', Events: 'events.md', Code: 'application.md' };
const SAYS = {
  Endpoints: 'answer requests', Tables: 'describe stored data', Screens: 'show screens', Calls: 'call other services', Events: 'send or receive messages',
  Addresses: 'get the start of their address from another file, so the address on the page is too short and callers of the full address are not found',
  Access: 'hold access rules that the program cannot give to one endpoint. An endpoint without a rule on these pages can still be protected there', Code: 'are written in a language that the program does not read',
};
const RULED = /\.RequireAuthorization\s*\(|FallbackPolicy|(?:ant|mvc|request|path)Matchers\s*\(|authorize(?:Http)?Requests|authorizeExchange|<(?:security:)?intercept-url|<security-constraint|permission_classes|@login_required|Depends\s*\(\s*\w*(?:user|auth|token|admin)|UseGuards\s*\(|setGlobalPrefix|APP_GUARD|AuthorizeFilter|\.use\s*\([^)\n]*(?:auth|passport|guard)|OncePerRequestFilter|HandlerInterceptor\b/i;

export function gaps(o, text) {
  const files = o.main.filter((f) => isCode(f) || (/\.xml$/.test(f) && /<entity-mappings\b/.test(text(f))) || /\.(prisma|jsp|razor|xhtml|aspx|ftl|vm|cshtml|xaml|twig|erb|hbs|mustache)$/i.test(f)), out = [], T = Object.entries(o.tables), known = new Set(T.flatMap(([n, t]) => [norm(n), ...(t.entity ? [norm(t.entity)] : [])])), n = (l, f) => l.filter((x) => x === f).length;
  const tableFiles = new Set(T.flatMap(([, t]) => [t.file, t.entityFile, ...(t.changed || [])])), got = { Endpoints: [...o.endpoints.map((e) => e.file), ...o.graphql.fields.map((g) => g.file)], // An address without one fixed word is a helper that others give the address to. What they give is not known.
    Calls: [...o.calls, ...o.clients].filter((c) => /[a-z]/i.test(c.path.replace(/\{[^}]*\}/g, ''))).map((c) => c.file), Events: [...o.sends, ...o.listens].map((x) => x[3]), Screens: [...o.screens.flatMap((x) => [x.from, x.file]), ...(o.routeFiles || [])] };
  // How many rows a file has. A table can stand in a migration and its class in another file, so the names are compared.
  const has = (k, f, s) => { if (k !== 'Tables') return n(got[k], f); if (tableFiles.has(f)) return 1e3; const l = /\.cs$/.test(f) ? [...s.matchAll(/DbSet<(\w+)>\s+(\w+)|IEntityTypeConfiguration<(\w+)>|CreateTable\s*\(\s*(?:name:\s*)?"(\w+)"/g)].map((m) => [m[1] || m[3] || m[4], m[2] || '']) : (o.ix.files[f]?.decl || []).map((d) => [d]); return l.filter((x) => x.some((y) => y && known.has(norm(y)))).length; };
  for (const [k, sign] of Object.entries(SIGNS)) {
    const sure = [], likely = []; let all = 0;
    for (const f of files) {
      const s = text(f); if (s.length > MAX) continue; const c = sign(f, s), name = (o.ix.files[f]?.decl || [])[0] || '', h = c || NAMED[k](f, name, s) ? has(k, f, s) : 0; if (h) all++;
      // One entry can have several signs, so only endpoints are compared one by one. For calls the reader itself counts those without an address.
      if (c > 0 && (!h || (k === 'Calls' && o.ix.files[f]?.missed) || (k === 'Endpoints' && c > h) || (k === 'Tables' && /\.cs$/.test(f) && /DbSet</.test(s) && c > h))) sure.push(f); else if (!c && !h && NAMED[k](f, name, s) && !NO_CLASS.test(s) && !/(Base|Abstract|Advice|Config\w*|Exception)\w*$/.test(name)) likely.push(f);
    }
    // A name alone is a weak sign. It counts when most of the files with such a name gave nothing.
    const l = [...sure, ...(likely.length > all ? likely : [])]; if (l.length) out.push(row(o, k, l));
  }
  const short = shortened(o, text); if (short.length) out.push(row(o, 'Addresses', short));
  const open = o.endpoints.filter((e) => !e.access), rules = open.length ? o.main.filter((f) => (isCode(f) || /\.xml$/.test(f)) && RULED.test(text(f))) : []; if (rules.length) out.push(row(o, 'Access', rules));
  const far = o.main.filter((f) => OTHER[B.extname(f).toLowerCase()] || (isCode(f) && text(f).length > MAX)); if (far.length) out.push(row(o, 'Code', far));
  // Nothing at all was recognised in an application of some size: the way it is written is not known here.
  const code = o.code.length; if (code > 4 && !out.length && !(o.endpoints.length + o.calls.length + T.length + o.screens.length + o.sends.length + o.listens.length + o.graphql.fields.length + o.clients.length) && !libraryLike(o)) out.push({ area: 'Code', files: o.code, says: 'gave no endpoint, call, table or screen. The program may not know the way this application is written', short: o.short });
  return out;
}
// Files whose endpoints are hung under an address that another file gives: MapGroup in C#, use('/x', router), include_router(prefix="/x").
function shortened(o, text) {
  const at = [...new Set(o.endpoints.map((e) => e.file))], out = new Set(), of = (re) => o.main.filter((f) => re.test(f));
  const cs = at.some((f) => /\.cs$/.test(f)) ? of(/\.cs$/).filter((f) => /I?EndpointRouteBuilder|RouteGroupBuilder|MapGroup\s*\(/.test(text(f))) : [];
  // The start can be handed on through several files.
  if (cs.some((f) => /MapGroup\s*\(\s*\$?"[^"]*\w/.test(text(f)))) for (let n = -1; n !== out.size;) { n = out.size; for (const f of cs) if (!out.has(f)) { const names = [...text(f).matchAll(/\b(\w+)\s*(?:<[^>]*>)?\(\s*(?:this\s+)?(?:IEndpointRouteBuilder|RouteGroupBuilder)\s+\w+/g)].map((m) => m[1]); if (names.length && cs.some((g) => g !== f && (out.has(g) || /MapGroup\s*\(|RouteGroupBuilder/.test(text(g))) && names.some((x) => [...text(g).matchAll(new RegExp(`(\\w+|\\))\\s*[.?!]+\\s*${x}\\s*(?:<[^>]*>)?\\(\\s*(\\w*)`, 'g'))].some((m) => !(m[1] === 'app' && !m[2]) && m[2] !== 'app')))) out.add(f); } }
  const web = at.filter((f) => WEB.test(f) && /\bRouter\s*\(/.test(text(f))), use = /\.use\(\s*['"`]\/(?!(?:api|rest|v\d+)?\/?['"`])[^'"`]+['"`]\s*,\s*(?!express\b|\w+\.static)[\w(]/; if (web.length) { const by = of(WEB).filter((f) => use.test(text(f))); for (const f of web) if (by.some((g) => g !== f)) out.add(f); }
  const py = at.filter((f) => /\.py$/.test(f) && /\b(APIRouter|Blueprint)\s*\(/.test(text(f))), under = /(?:include_router|register_blueprint)\([^)]*\b(?:url_)?prefix\s*=\s*(?!\s*["'](?:\/?(?:api|rest|v\d+))?\/?["'])/; if (py.length) { const by = of(/\.py$/).filter((f) => under.test(text(f))); for (const f of py) if (by.some((g) => g !== f)) out.add(f); }
  return at.filter((f) => out.has(f));
}
const libraryLike = (o) => (o.modules || []).some((m) => m[1]) && !o.libs.some(([a]) => /express|nest|spring-boot-starter-web|AspNetCore|django|flask|fastapi|angular|react|vue/i.test(a));
const row = (o, area, files) => ({ area, files, says: SAYS[area], short: o.short });
const some = (g) => `${g.files.slice(0, 4).map(g.short).join(', ')}${g.files.length > 4 ? ` and ${g.files.length - 4} more` : ''}`;
export const cells = (g) => [g.area, g.files.length, `${/Access|Addresses|Code/.test(g.area) ? '' : 'seem to '}${g.says}`, some(g)];
export const HEAD = ['Missing', 'Files', 'These files', 'For example'], TITLE = 'Not complete', ABOUT = 'The code holds more than this page shows. A row that is missing here does not mean "there is none": search the code.';
export const unread = (g) => [`${g.area}: ${g.area === 'Addresses' ? "only the last part is known" : "code that was not read"} (see ${WHERE[g.area]})`, `${g.files.length} file${g.files.length > 1 ? 's' : ''}: ${some(g)}`];

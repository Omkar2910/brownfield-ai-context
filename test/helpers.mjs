import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
export const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const g = (d, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { cwd: d, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
export function put(d, files) { for (const [f, s] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), s); } }
export const get = (d, f) => fs.readFileSync(path.join(d, f), 'utf8');
export function commit(d, m = 'c') { g(d, 'add', '-A'); g(d, 'commit', '-qm', m); }
export function repo(files, { install = [] } = {}) {
  const d = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ctx-')), 'repo'); fs.mkdirSync(d); g(d, 'init', '-q', '-b', 'main'); put(d, files); commit(d);
  if (install) { const r = inst(d, ...install); if (r.code) throw new Error(r.out); commit(d, 'kit'); } return d;
}
const env = { ...process.env }; delete env.NODE_TEST_CONTEXT;
const sp = (a, d, input) => { const r = spawnSync(process.execPath, a, { cwd: d, input: input ?? '', encoding: 'utf8', env }); return { code: r.status, out: r.stdout + r.stderr }; };
export const inst = (d, ...a) => sp([path.join(KIT, 'install.mjs'), d, ...(a.includes('--plugin') ? [] : ['--files']), '--no-catalog', ...a], d);
export const ctx = (d, args, input) => sp(['.ctx/ctx.mjs', ...args], d, input);
export const conf = (d, o) => put(d, { '.ctx/config.json': JSON.stringify({ ...JSON.parse(get(d, '.ctx/config.json')), ...o }) });
export const SHOP = {
  'package.json': JSON.stringify({ name: 'shop', scripts: { build: 'node -e 0', test: 'node --test' } }),
  'src/order/order.service.ts': "import { HttpClient } from 'http';\nexport class OrderService {\n  private ordersPath = '/v1/orders';\n  constructor(private http: HttpClient) {}\n  cancel(id: string) { return this.http.post(`${this.ordersPath}/${id}/cancel`, {}); }\n  list() { return this.http.get<Array<Map<string, any>>>('/v1/orders'); }\n  total(lines: any[]) { return lines.length; }\n}\n",
  'src/order/order.service.spec.ts': "import { OrderService } from './order.service';\ntest('x', () => {});\n",
  'src/order/order-list.component.ts': "import { OrderService } from './order.service';\n@Component({ selector: 'shop-order-list', templateUrl: './order-list.component.html' })\nexport class OrderListComponent {}\n",
  'src/order/order-list.component.html': '<shop-money [amount]="1"></shop-money>\n',
  'src/shared/money.component.ts': "@Component({ selector: 'shop-money' })\nexport class MoneyComponent {}\n",
  'src/late/late-fee.ts': 'export const MAX_FEE = 25;\nexport function lateFee(days: number) { return Math.min(days, MAX_FEE); }\n',
  'README.md': '# Shop\n',
};
export const API = {
  'pom.xml': '<project><artifactId>orders-api</artifactId></project>',
  'src/main/java/a/api/OrderController.java': 'package a.api;\nimport a.core.OrderService;\n@RestController\n@RequestMapping("/v1/orders")\npublic class OrderController {\n  private OrderService s;\n  @GetMapping\n  public Object list() { return null; }\n  @PostMapping("/{id}/cancel")\n  public Object cancel(String id) { return s.cancel(id); }\n}\n',
  'src/main/java/a/api/Paths.java': 'package a.api;\npublic class Paths { public static final String BASE = "/v1/refunds"; }\n',
  'src/main/java/a/api/RefundResource.java': 'package a.api;\n@Path(Paths.BASE)\npublic class RefundResource {\n  @GET\n  @Path("{" + X.ID + "}")\n  public Object one() { return null; }\n  @POST\n  public Object add() { return null; }\n}\n',
  'src/main/java/a/core/OrderService.java': 'package a.core;\nimport a.data.OrderRepository;\npublic class OrderService { OrderRepository r; public Object cancel(String id) { return null; } }\n',
  'src/main/java/a/data/OrderRepository.java': 'package a.data;\npublic interface OrderRepository { @Query("select * from shop_order where id = 1") OrderEntity one(); }\n',
  'src/main/java/a/data/OrderEntity.java': 'package a.data;\n@Entity\n@Table(name = "shop_order")\npublic class OrderEntity {}\n',
  'src/test/java/a/core/OrderServiceTest.java': 'package a.core;\nclass OrderServiceTest { OrderService s; }\n',
};

# 线段树讲义与代码修正汇总

以下行号对应仓库中的 [lesson.md](lesson.md)、[Segment_Tree.cpp](Segment_Tree.cpp) 和 [Persistent_Segment_Tree.cpp](Persistent_Segment_Tree.cpp)。此页记录待合入的修正文案与代码片段，第三节的 Markdown 可按授课需要直接粘贴到讲义。

## 1. `lesson.md` 修正汇总

| 行号 | 原文摘录 | 问题与触发条件 | 建议修正 |
| --- | --- | --- | --- |
| 8、18–22 | “q 次查询”与“所有包含第 `pos` 个元素的前缀和” | 操作包含更新。给 `[L,R]` 加 `x` 时，受影响的前缀和从 `L` 开始，变化量也随位置变化。例如 `RANGE 2 4 3` 使 `P[2]`、`P[3]`、`P[4]` 分别增加 `3`、`6`、`9`，`P[5]` 也增加 `9`。 | 改为“`q` 次操作”。设 $P_i=\sum_{j=1}^i a_j$，单点加使 $i\ge pos$ 的 $P_i$ 增加 $x$；区间加使 $P_i$ 增加 $x\max(0,\min(i,R)-L+1)$。显式维护前缀和的两种更新最坏均为 $\Theta(n)$。 |
| 51 | “最大为 `n*4-5`” | 这个值无法作为通用上界。`n=1` 时根编号是 `1`，公式却给出 `-1`。 | 根深度取 `0`，最大深度 $h=\lceil\log_2 n\rceil$。堆式编号至多 $2^{h+1}-1<4n$，因此长度 `4*n` 的数组足够。 |
| 54–57、158 | `int a[n+1]`、`int val[n<<2]` 与 `void build(...)` | 运行期长度的 C 风格数组不属于标准 C++。整段放在全局会遇到未声明的 `n` 和全局 `for`，整段放进 `main` 又不能在函数内定义 `build`。 | 全局声明 `std::vector<long long> a, val, lazy;`，在 `main` 读完 `n` 后分别 `assign(n+1, 0)`、`assign(4*n, 0)`、`assign(4*n, 0)` 再建树。 |
| 59 | `val[p]=a[L]` | 叶子赋值之后缺分号，任意输入均无法编译。 | `val[p] = a[L];` |
| 96–104 | `if(mid<=L)` | 分支只看当前节点的端点，完全忽略 `pos`。在 `[1,2]` 修改 `pos=2` 会写到位置 `1`。 | `if (pos <= mid) modify(p<<1, L, mid, pos, x);`，否则递归右子树，再 `pushup(p);`。 |
| 115–125 | `void query(...)` | 函数返回 `val[p]`，两侧递归时还把返回值相加。全覆盖与跨中点情况均无法编译。 | 将返回类型改成 `long long`，两侧按从左到右合并。 |
| 136、138 | “子节点存储的区间长度为 $\lceil len/2\rceil$”，“路径的长度等于……深度” | `len=3` 时两子区间长度为 `2`、`1`。深度按边计数时，访问节点数比深度多一。 | 左、右长度分别为 $\lceil len/2\rceil$、$\lfloor len/2\rfloor$。若对应叶子深度为 $d$，访问 $d+1$ 个节点。 |
| 142–149 | “三种情况”及“同一层……拼接成 `[1,n]`” | 少列了无交集的剪枝。`n=5` 时最深层只有 `[1,1]`、`[2,2]`，因为其余路径已在更浅层终止。 | 补“无交集：不访问该子树”。证明只需同层区间两两不相交。每层至多两个部分相交节点，因为每个都含查询的一个端点。下一层至多访问 $2\cdot 2=4$ 个节点，遇完全覆盖时直接返回。 |
| 155 | “时间复杂度又会变成 $O(\log n)$” | 朴素做法会逐个改叶子。更新整个 `[1,n]` 时访问 $2n-1$ 个节点。 | 改为“逐叶处理最坏为 $\Theta(n)$，用懒标记在首次完全覆盖时截停，单次操作为 $O(1+\log n)$”。 |
| 158–165、179、202–203、214、255–266 | `int val[...]`、`int lazy[...]` 与 `(R-L+1)*x` | 区间和、标记和乘积均可能溢出。给长度为 `3` 的零数组整体加 `1000000000` 已超出有符号 32 位上界。只扩大赋值目标的类型，两个 `int` 操作数仍按 32 位相乘。 | 将 `val`、`lazy`、增量和查询结果统一为 `long long`，用 `val[p] += 1LL * (R-L+1) * x;`。若题目范围可能超过 64 位，按第二节的上界选择更宽类型。 |
| 183–186、218–222 | `/* 递归修改，和区间查询完全相同 */` | 两块都是省略版。直接复制时，诸如在 `[1,4]` 修改 `[2,3]` 的部分覆盖会跳过子树更新。 | 用下方完整的 `apply`、`pushdown`、`modify` 片段。递归到相交子区间前先 `pushdown`，回溯时 `pushup`。 |
| 191、227–231 | “过时或者未定义”“任何祖先链上有懒标记的节点，其信息都是过时的” | 已建树时节点值有定义。其遗漏的更新取决于祖先标记的和，例如两层分别有 `+5` 和 `−5` 时会抵消。 | “节点自身的 `val` 已含自身 `lazy`。祖先有未下传的更新时，节点 `val` 可能少计贡献。向子树递归前下传即可维持访问时的不变量。” |
| 158、198–207 | `val` 数组与 `v[p<<1]`、`v[p<<1\|1]` | `pushdown` 使用了未声明的 `v`。整段加后查询子区间会用到这里。 | 统一用 `val`，或直接通过同一个 `apply` 更新两个儿子的 `val` 和 `lazy`，再清零父标记。 |
| 241 | “退出每一个节点之前……pushup” | 叶子已经写入新值，区间修改的全覆盖节点 `val` 已由 `apply` 更新；再从子树拉取会覆盖本次修改。 | “当修改递归更新了子节点，父节点在回溯时 `pushup`。” |
| 295–307 | $f(a\oplus b)=f(a)\oplus f(b)$ 与“给懒标记也乘” | 若摘要只含区间和，直接对两个和值各加同一个 `x` 会计数错误。仿射操作的组合有时序，先加 `3` 再乘 `2` 会使旧常数项变为 `6`。 | 摘要包含长度或按长度定义标记作用。区间和的 `ax+b` 对应 $s\leftarrow as+b\cdot len$。旧标记 $(a_0,b_0)$ 后接新标记 $(a_1,b_1)$，合成为 $(a_1a_0,a_1b_0+b_1)$；赋值是 $(0,b)$。 |
| 308–312 | “区间乘（正数）”“区间反转”“为负数时为 `v`” | 乘 `0` 也可处理。`0/1` 互换与区间倒序是不同操作。对全负数组，允许选空子段时最大子段和为 `0`。 | 最大值与最小值一起维护可处理负数乘法。用“区间翻转（按位取反）”表示 `0/1` 互换。非空最大子段和的整段赋值公式为 $\max(v,v\cdot len)$，允许空段时外层再与 `0` 取最大。 |
| 318、343–352 | “进入到一个新的节点……初始化”；`void query(int &p,...)`、`if(!p) p=++tot;`、末尾 `pushup(p);` | 空树上第一次查询就会开点，而实际贡献为 `0`。查询会返回值，却声明为 `void`。末尾的 `pushup` 位于所有返回路径之后。 | `long long query(int p, ...)`，函数开头遇 `p==0` 立即返回 `0`。查询不分配、不合并写回。把 `pushup` 放入 `modify` 回溯。 |
| 334–337、354–355 | `int v[...]`、`root=tot=0;`、`void modify(int p,...)` | 三次 `ADD 1 1000000000` 就使根和超过 32 位。`p` 按值传时，空根或子指针无法获得新编号。复用节点池时只清 `tot` 会使旧儿子留在重用槽。 | `v` 用 `long long`，索引用 `int`。固定数组版本用 `int& p`，新开节点显式把 `v[p]`、`ls[p]`、`rs[p]` 清零。保留 `0` 为零哨兵。 |
| 37、62、348、400、424 等 | `mid=(L+R)>>1` | 对文中 `V=10^9` 的 32 位正端点仍能工作。通用值域扩大时，譬如 `L=1800000000`、`R=2000000000`，`L+R` 超过 `INT_MAX`。 | 对本文非负端点使用 `int mid = L+(R-L)/2;`。若有跨越整个有符号范围的端点，使用 C++20 的 `std::midpoint(L,R)`。 |
| 368、369 | $1\le L\le L\le 10^9$ 与“只进行第 `l` 到第 `r` 次” | 条件遗漏 `R`，不能表达 `L>R` 或 `R>10^9` 这类无效查询。 | 改为 $1\le l\le r\le n,\quad 1\le L\le R\le 10^9$。所求为 $T_r([L,R])-T_{l-1}([L,R])$，即第 `l` 到第 `r` 次更新对该值域的贡献。 |
| 381–386、393–395 | “$\log V$ 个点”“$q$ 个根节点”“`if(!rt2)`” | 一次路径复制含根与叶，`V=1` 也会复制一个节点。本例根数由更新数 `n` 决定。若复用非零输出根槽，条件分配可能原地改写仍被历史版本引用的节点。 | 最多 $1+\lceil\log_2 V\rceil$ 个新节点。保留 `rt[0]`，共 `n+1` 个根条目。每次复制都分配新节点，`rt2 = ++tot;`，并从旧节点复制未修改的链接。 |
| 430 | `T.query(T.rt[l-1],T.rt[r],1,1e9,L,R)` | 复制成 C++ 语句时缺分号。`1e9` 是浮点字面量。 | `const int V = 1'000'000'000;` 并写 `cout << T.query(T.rt[l-1], T.rt[r], 1, V, L, R) << '\n';`。 |
| 441、447–449 | “只……前缀和/差分”“不能……pushdown” | 将任意两个版本的聚合做差需要可做差的摘要，本例为和。保存并访问单个历史版本可维护最值等结合运算；直接改共享子节点才会污染旧版本。 | “本节用版本差分求和。区间更新也可在修改前克隆将被写入的子节点，标记永久化是本文采用的替代方案。” |
| 474–480 | 形参只有 `pos`，递归却传入 `ql,qr,pos` | `ql` 和 `qr` 未声明，递归实参多两个，任意输入均不能编译。 | 左侧 `query(ls[rt1], ls[rt2], L, mid, pos)`，右侧 `query(rs[rt1], rs[rt2], mid+1, R, pos)`，再加当前节点 `v[rt2]-v[rt1]`。 |
| 488、500–503、518–527 | “`val` 表示这个节点的总和”；`int res=len*(tag[rt2]-tag[rt1]);` | `val` 含当前节点自身 `tag` 及其子树的贡献，未含祖先标记。全区间 `[1,4]` 加 `7` 后，根 `val=28`，未分配的子节点仍为 `0`。长度乘积和版本差分也可能超过 32 位。 | 写清 `val` 的不变量。全覆盖返回 `val` 差；部分覆盖先加当前节点 `tag` 差乘交长，再走相交分支。相交前提下 $len=\min(R,qr)-\max(L,ql)+1$，若允许任意区间则取 $\max(0,len)$。权值、标记和返回值使用满足题目上界的宽类型。 |
| 527 | `query(ls[rt1],ls[rt1],L,mid,ql,qr)` | 跨中点时左边使用相同版本相减，丢掉所有左侧新增贡献。值域 `[1,4]`、第一个版本仅 `[2,2]` 加 `7`，查询 `[2,3]` 应为 `7`，原分支得到 `0`。 | `query(ls[rt1], ls[rt2], L, mid, ql, qr)`，右侧照旧，最后加 `res`。 |
| 549、568–574 | “内层 $sum$ 树进行修改，将区间，如果被包含……” | 半截句漏写内层区间及增量，也把外层 `val` 树称为 `sum` 树。矩形修改只覆盖外层节点的一部分时，`val` 树仍须更新。 | “外层交长为 $len_x$。对该节点内层 `val` 树的 $[ql_2,qr_2]$ 加 $x\cdot len_x$。若外层节点完全被覆盖，再向同一 $Y$ 区间的 `tag` 树加 $x$ 并停止外层递归。” |
| 553–570、588–608 | `v[M*150],tag[M*150]`、`x*len` 与 `int res=...` | 矩形面积乘增量可超过 32 位。`4×4` 全格加 `10^9` 时总和为 $1.6\times 10^{10}$。定长池的容量要按外内层一共会创建的节点核算。 | 宽类型贯穿 `modify_in` 的增量、`val/tag` 与两个查询的返回值，且乘法先提升类型。节点编号仍可用 `int`，在分配前检查池容量；每次更新最多新增 $O((1+\log n)(1+\log m))$ 个内层节点。 |
| 588–597 | `int query_in(int p,...)` 无空指针判断 | 该片段若使用零初始化的哨兵，空树查询仍能算出 `0`，但会无谓递归。哨兵失去零值时会读到不属于当前树的状态。 | 函数开头加 `if (p == 0) return 0;`，保持 `v[0]`、`tag[0]`、`ls[0]`、`rs[0]` 为零。 |
| 614、636–650 | “李超线段是是”“两个子区间中至少有一个被……完全包含” | 有重复用字。判定依据是两函数之差的线性，而非子区间相互包含。`V=1` 时仍会操作一个节点。 | 改为“李超线段树是一类……”。中点胜者留在当前节点，落败者只能在至多一侧端点严格占优。区间插入复杂度 $O((1+\log V)^2)$，单点查询 $O(1+\log V)$。 |
| 619、646、652、655–659、703–704 | “相同取编号最小的”与仅比较 `val`；`return x*a+b;`、`-inf` | 所附代码只返回最大值。两条重合线段无法分辨编号；例如 `x=10^9`、斜率 `3` 时 `int` 求值溢出；`inf` 在片段里没有定义。 | 若题目要编号，线对象带 `id`，所有比较统一按函数值降序、编号升序。用宽类型求值 `1LL*x*a+b` 并按范围再提升；空结果用 `std::optional`，或定义一个严格小于所有合法值的哨兵。 |
| 671–675 | `if(L==R) return;` 在 `lazy[p]=g;` 之前 | 在同一叶子先插入 `y=1`、再插入 `y=3` 时，第二条线中点取胜，交换后却没有写回。查询仍为 `1`。 | 交换后立即执行 `lazy[p] = g;`，然后检查叶子。非叶按左、右端点用 `if` / `else if` 递归。 |

懒标记区间加的完整回溯片段。入口保证修改区间合法，`val`、`lazy` 的类型为 `long long`。

```cpp
void apply(int p, int L, int R, long long x) {
    val[p] += 1LL * (R - L + 1) * x;
    lazy[p] += x;
}

void pushdown(int p, int L, int R) {
    if (L == R || lazy[p] == 0) return;
    const int mid = L + (R - L) / 2;
    apply(p << 1, L, mid, lazy[p]);
    apply(p << 1 | 1, mid + 1, R, lazy[p]);
    lazy[p] = 0;
}

void modify(int p, int L, int R, int ql, int qr, long long x) {
    if (ql <= L && R <= qr) {
        apply(p, L, R, x);
        return;
    }
    pushdown(p, L, R);
    const int mid = L + (R - L) / 2;
    if (ql <= mid) modify(p << 1, L, mid, ql, qr, x);
    if (mid < qr) modify(p << 1 | 1, mid + 1, R, ql, qr, x);
    val[p] = val[p << 1] + val[p << 1 | 1];
}
```

动态开点的读取和写入。`v` 用宽类型，`ls`、`rs` 用 `int`。固定数组节点池需在外层按操作上界预分配，`0` 是空指针。

```cpp
long long query(int p, int L, int R, int ql, int qr) {
    if (p == 0 || qr < L || R < ql) return 0;
    if (ql <= L && R <= qr) return v[p];
    const int mid = L + (R - L) / 2;
    long long result = 0;
    if (ql <= mid) result += query(ls[p], L, mid, ql, qr);
    if (mid < qr) result += query(rs[p], mid + 1, R, ql, qr);
    return result;
}

void modify(int& p, int L, int R, int pos, long long x) {
    if (p == 0) {
        p = ++tot;
        ls[p] = rs[p] = 0;
        v[p] = 0;
    }
    if (L == R) {
        v[p] += x;
        return;
    }
    const int mid = L + (R - L) / 2;
    if (pos <= mid) modify(ls[p], L, mid, pos, x);
    else modify(rs[p], mid + 1, R, pos, x);
    v[p] = v[ls[p]] + v[rs[p]];
}
```

李超线段树以 `better(f, g, x)` 同时处理最大值及编号。仅查询函数值时，把编号比较去掉即可。

```cpp
bool better(const func& f, const func& g, int x) {
    const auto a = f.val(x);
    const auto b = g.val(x);
    return a > b || (a == b && f.id < g.id);
}

void update(int p, int L, int R, func f) {
    if (!vis[p]) {
        vis[p] = true;
        lazy[p] = f;
        return;
    }
    const int mid = L + (R - L) / 2;
    func g = lazy[p];
    if (better(f, g, mid)) std::swap(f, g);
    lazy[p] = g;
    if (L == R) return;
    if (better(f, g, L)) update(p << 1, L, mid, f);
    else if (better(f, g, R)) update(p << 1 | 1, mid + 1, R, f);
}
```

## 2. 两个 C++ 模板的修正建议

| 文件与行号 | 原文 | 问题与可重现输入 | 修正 |
| --- | --- | --- | --- |
| `Persistent_Segment_Tree.cpp:27` | `rs[rt2] = rs[rt2];` | 新节点在左支复制路径之外无法继承旧右子树。先在 `1000000000` 加 `7`，再在 `1` 加 `3`，查询更新 `[1,2]` 对位置 `1000000000` 的贡献，原程序返回 `0`，正确值是 `7`。 | `rs[rt2] = rs[rt1];`。保留第 26 行的左指针复制，递归只负责覆盖被修改一侧。 |
| `Persistent_Segment_Tree.cpp:3、11–19、33–42` | `#define int long long`、三个长整型节点数组与全池预清理 | `n=10^5` 时，这三个静态数组共约 120 MB。节点编号按最大复制节点数估算可放入 `int`。根和最大可到 $10^{14}$。 | 只给 `v`、增量和查询结果用 `long long`，索引使用 `int`。每次分配复制旧节点的全部字段，重建时把 `tot`、`rt[0]` 与 0 号节点归零；按 $1+n(1+\lceil\log_2 V\rceil)$ 预留节点池。中点使用 `L + (R-L)/2`。 |
| `Segment_Tree.cpp:4–6、10、81–83` | `M=2e5+5`、`T.build(1,1,n)` | 讲义给出 `n≤5×10^5`，当 `n≥200005` 时会越界读写 `a`。`n=0` 时入口产生无效区间。 | 读入后按 `n` 分配 `a` 的 `n+1` 项与 `v/lazy` 的 `4*n` 项，并校验 `n>=1`。 |
| `Segment_Tree.cpp:6、10、14–16、36–55、66` | `int` 存初值、和、标记、增量与查询返回值 | 全段 `[1,3]` 加 `1000000000` 后需要保存 `3000000000`。即使把 `v` 改宽，两个 `int` 相乘仍会先溢出。 | `a`、`v`、`lazy`、`x` 和两个 `query` 返回值都用 `long long`，在乘法前提升操作数。位置、区间端点与节点编号保留索引类型。 |
| `Segment_Tree.cpp:18–27` | `if(lazy[p])` 与 `lazy[p]=v[p]=0;` | 现有合法递归会在叶子处停止，因此 `pushdown` 的调用者目前保障了非叶条件。未来若直接调用带标记的叶子，会写到不存在的儿子。 | 可将 `pushdown` 的入口写为 `if (L == R \|\| lazy[p] == 0) return;`。保留 `build` 对访问节点的清零，以支持同一实例再次建树。 |
| `Segment_Tree.cpp:84–86` | `int ql,qr,x;` 后直接 `query`、`modify` | 未读取三个变量即使用，且 `query` 的结果被丢弃。任意合法初始数组都会触发这一问题。 | 将末尾示例替换为下方操作循环，先读齐每条命令的参数，验证范围，查询时输出结果。 |

主席树回归输入，按程序现有的 `n q`、`n` 行修改及 `q` 行查询格式填写。结果应为 `7`。

```text
2 1
1000000000 7
1 3
1 2 1000000000 1000000000
```

普通线段树可在读入数组并建树后接上操作循环。示例约定接下来先读 `q`，再读 `q` 行 `Q L R`、`ADD pos x` 或 `RANGE L R x`。

```cpp
int q;
if (!(cin >> q) || q < 0) return 1;
while (q--) {
    std::string op;
    int L, R;
    long long x;
    if (!(cin >> op)) return 1;
    if (op == "Q") {
        if (!(cin >> L >> R) || L < 1 || L > R || R > n) return 1;
        cout << T.query(1, 1, n, L, R) << '\n';
    } else if (op == "ADD") {
        if (!(cin >> L >> x) || L < 1 || L > n) return 1;
        T.modify(1, 1, n, L, x);
    } else if (op == "RANGE") {
        if (!(cin >> L >> R >> x) || L < 1 || L > R || R > n) return 1;
        T.modify(1, 1, n, L, R, x);
    } else {
        return 1;
    }
}
```

若 $|a_i|\le A$、每次 $|x|\le X$，经过 $q$ 次修改之后，任一区间和的安全上界是 $n(A+qX)$。用更宽类型计算这个上界并选取存储类型。若 $n=q=5\times10^5$ 且 $X=10^9$，连续全区间加的贡献可到 $2.5\times 10^{20}$，需要例如 GCC/Clang 的 `__int128` 或多精度整数。采用更宽类型时，乘积、标记、中间累加和最终输出都要一起处理。

## 3. 可视化使用与 `lesson.md` 嵌入

从 [可视化总览](visualizers/index.html) 选择模块和版本。两版都可选预设、输入自定义命令和逐步播放。点击截图打开网页后，用 `←` / `→` 步进、空格播放或暂停，也可用进度条和倍速控件。主席树页面可拖拽旋转、缩放和切换视角。

| 版本 | 适合的授课方式 | 取舍 |
| --- | --- | --- |
| 澄墨纸白 | 边讲边修改输入，板演递归路径、结点和、懒标记与版本差分。 | 全程交互，使用纸白 SVG 或 Canvas 图形。 |
| Manim 3Blue1Brown | 使用 Manim 预渲染的精选预设，逐步重播生成的动画。课堂临时出题时可点「立即运行」，继续用同一套输入和播放控制。 | 精选预设无需安装即可播放。实时引擎即时计算自定义输入。将自定义输入渲染成 Manim 影片需要 Python 依赖和本机渲染时间。 |

Python Manim Community 按算法轨迹构造图形和动画。每一步通过 `next_section` 建独立章节，`--save_sections` 输出 MP4，网页用 `<video>` 按步加载对应片段。中文和数学符号由 Pango 渲染，主席树影片用 `ThreeDScene` 的空间运镜。

如需把自定义输入渲染成影片，在仓库根目录安装 Python 依赖，确认 `ffmpeg` 已可从命令行调用，再运行以下命令。也可单独启动本地服务，在 Manim 网页点击「真 Manim 后台渲染」。网页会在生成后加载分节，输入区可复制同一组输入的 CLI 命令。

```powershell
python -m pip install -r manim_scenes/requirements.txt
python manim_scenes/render.py 01-build --input "2 7 9"
python manim_scenes/server.py
```

多行操作也可以保存在 UTF-8 的 `my-input.json`。例如 `{ "module": "04-lazy-range", "input": "1 2 3 4", "ops": "RANGE 1 4 3\nQ 2 3" }`。运行 `python manim_scenes/render.py --json my-input.json --output my-clips` 后，就可在 `my-clips` 中查看生成的 MP4。

两版网页和已随仓库提供的 MP4 可通过 `file://` 直接打开。把下面任意一条 Markdown 放到 `lesson.md` 对应小节，外层链接指向 HTML，里面的图片指向同一模块、同一版本的预览截图。在本地 Markdown 预览中点击截图即可打开。若预览器对本地链接有自己的安全策略，可以直接从文件管理器打开目标 HTML。

### 澄墨纸白版

```markdown
[![引入 · 前缀和与线段树](visualizers/screenshots/00-intro-editorial.png)](visualizers/editorial/00-intro.html)
[![建树与 pushup](visualizers/screenshots/01-build-editorial.png)](visualizers/editorial/01-build.html)
[![单点查询与修改](visualizers/screenshots/02-point-ops-editorial.png)](visualizers/editorial/02-point-ops.html)
[![区间查询与复杂度](visualizers/screenshots/03-range-query-editorial.png)](visualizers/editorial/03-range-query.html)
[![区间修改与懒标记](visualizers/screenshots/04-lazy-range-editorial.png)](visualizers/editorial/04-lazy-range.html)
[![动态开点线段树](visualizers/screenshots/05-dynamic-sparse-editorial.png)](visualizers/editorial/05-dynamic-sparse.html)
[![主席树的 3D 版本层](visualizers/screenshots/06-persistent-3d-editorial.png)](visualizers/editorial/06-persistent-3d.html)
[![标记永久化](visualizers/screenshots/07-permanent-tag-editorial.png)](visualizers/editorial/07-permanent-tag.html)
[![二维树套树](visualizers/screenshots/08-tree-of-trees-editorial.png)](visualizers/editorial/08-tree-of-trees.html)
[![李超线段树](visualizers/screenshots/09-lichao-editorial.png)](visualizers/editorial/09-lichao.html)
```

### Manim 3Blue1Brown 版

```markdown
[![引入 · 前缀和与线段树](visualizers/screenshots/00-intro-manim.png)](visualizers/manim/00-intro.html)
[![建树与 pushup](visualizers/screenshots/01-build-manim.png)](visualizers/manim/01-build.html)
[![单点查询与修改](visualizers/screenshots/02-point-ops-manim.png)](visualizers/manim/02-point-ops.html)
[![区间查询与复杂度](visualizers/screenshots/03-range-query-manim.png)](visualizers/manim/03-range-query.html)
[![区间修改与懒标记](visualizers/screenshots/04-lazy-range-manim.png)](visualizers/manim/04-lazy-range.html)
[![动态开点线段树](visualizers/screenshots/05-dynamic-sparse-manim.png)](visualizers/manim/05-dynamic-sparse.html)
[![主席树的 3D 版本层](visualizers/screenshots/06-persistent-3d-manim.png)](visualizers/manim/06-persistent-3d.html)
[![标记永久化](visualizers/screenshots/07-permanent-tag-manim.png)](visualizers/manim/07-permanent-tag.html)
[![二维树套树](visualizers/screenshots/08-tree-of-trees-manim.png)](visualizers/manim/08-tree-of-trees.html)
[![李超线段树](visualizers/screenshots/09-lichao-manim.png)](visualizers/manim/09-lichao.html)
```

## 4. 网站与个人博客部署指南

`visualizers/` 是可直接发布的静态目录。上传时保留其中的页面、`assets/`、`manim/media/` 和 `screenshots/` 的位置。发布到域名根目录或博客子路径都可以，网页会用相对路径加载样式、脚本和影片。公网 Manim 页面直接播放已发布的预设影片，自定义输入即时切换到实时引擎。本地 Python 渲染按钮继续在 `file://` 与本机 HTTP 页面使用。

### GitHub Pages

1. 在仓库的 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。 [GitHub Pages 官方设置指南](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
2. 推送到 `main` 会触发 **Deploy visualizers to GitHub Pages**。也可在 **Actions → Deploy visualizers to GitHub Pages → Run workflow** 手动运行。 [部署工作流](.github/workflows/deploy-visualizers.yml)
3. 从成功运行的 `github-pages` 部署记录打开站点。工作流将 `visualizers/` 的内容直接发布到站点根目录，并保留 `.nojekyll`。项目站点的总览地址形如 `https://example-owner.github.io/example-repo/`。

### 拷入已有博客或单独托管

| 平台 | 放置位置与部署设置 |
| --- | --- |
| Hexo | 拷贝到 `source/visualizers/`。在 `_config.yml` 的 `skip_render` 中添加 `'visualizers/**/*'`，然后执行 `hexo generate`。 [Hexo 配置说明](https://hexo.io/docs/configuration.html#Directory) |
| Hugo | 拷贝到 `static/visualizers/`，随 `hugo build` 原样输出。 [Hugo 静态目录说明](https://gohugo.io/getting-started/directory-structure/#directories) |
| VitePress | 若源目录是 `docs/`，拷贝到 `docs/public/visualizers/`。其他项目使用其源目录下的 `public/visualizers/`。 [VitePress 公共目录说明](https://vitepress.dev/guide/asset-handling#the-public-directory) |
| Astro | 拷贝到 `public/visualizers/`，随 `astro build` 原样输出。 [Astro 静态资源说明](https://docs.astro.build/en/guides/imports/#files-in-public) |
| Vercel | 单独发布时，选择 **Other** 预设，Root Directory 设为 `visualizers`，将 Build Command 覆盖为空，使用项目目录作为输出。已有博客按对应框架放入静态目录。 [Vercel 构建设置](https://vercel.com/docs/builds/configure-a-build) |
| Cloudflare Pages | 使用 **Direct Upload** 上传 `visualizers/`。接入 Git 时，也可把构建输出目录设为 `visualizers`，构建命令设为 `exit 0`。 [Cloudflare 静态 HTML 指南](https://developers.cloudflare.com/pages/framework-guides/deploy-anything/) |
| Netlify | 将 `visualizers/` 拖入 **Netlify Drop**。接入 Git 时，构建命令留空，Publish directory 设为 `visualizers`。 [Netlify 发布指南](https://docs.netlify.com/manage/projects/add-new-project/) |

随已有博客部署时，保留博客本身的发布前缀。例如站点位于 `https://blog.example.com/notes/`，上述静态目录中的总览通常位于 `https://blog.example.com/notes/visualizers/index.html`。先打开总览确认实际路径，再将它作为 iframe 地址的起点。

### 在文章中嵌入

在已部署模块的正常页面选择预设或运行自定义输入，跳到希望分享的步骤，再点「复制博客嵌入代码」。粘贴到支持原生 HTML 的 Markdown 文章中。若渲染器会过滤 `<iframe>`，可用同一段 HTML 制作主题组件或短代码。网页上复制出的代码带有当前部署的绝对地址。本地 `file://` 页面复制出的 `./visualizers/…` 从文章网址解析，可将 `visualizers/` 放到该网址对应目录，或将 `src` 改为已发布的 HTTPS 地址。

下面的示例让二维树套树从第 30 步以 Manim 影片打开。替换 `src` 中的部署地址即可。

```html
<iframe
  id="segtree-viz"
  src="https://blog.example.com/notes/visualizers/manim/08-tree-of-trees.html?embed=1&amp;preset=0&amp;step=30&amp;engine=video"
  title="二维树套树交互演示"
  height="620"
  loading="lazy"
  allowfullscreen
  style="display:block;width:100%;border:0">
</iframe>
```

| 参数 | 用法 |
| --- | --- |
| `embed=1` | 开启紧凑样式，保留切换版本和在新窗口打开的入口。直接分享整页时省略。 |
| `preset=0`、`1`、`2` | 选择第一个、第二个、第三个教学预设，从 `0` 起算。 |
| `step=N` | 跳到第 $N$ 步，从 `1` 起算，与播放器显示的步数一致。 |
| `input` | 初始数组或值域，也可以是网格尺寸。例 `1 2 3 4`、`8`、`4x4`。 |
| `ops` | 自定义操作序列，每行一条命令。使用 `URLSearchParams` 编码空格、换行和其他字符。 |
| `mode=basic` 或 `mode=full` | 仅用于 `07-permanent-tag`。配合 `input=4` 或 `input=8` 选择模式与区间长度。 |
| `engine=video` 或 `engine=live` | 仅用于 Manim 版。`video` 优先播放对应预设的已发布影片，找不到匹配影片时自动使用实时引擎。`live` 直接使用实时引擎。 |

用 `URLSearchParams` 生成自定义演示链接，便于输入多行命令。以下示例可运行在浏览器控制台，得到的 URL 可放入 iframe 的 `src`。手写 HTML 属性时用 `&amp;` 分隔查询参数。

```javascript
const demo = new URL('https://blog.example.com/notes/visualizers/manim/07-permanent-tag.html');
demo.search = new URLSearchParams({
  embed: '1',
  input: '8',
  mode: 'full',
  ops: 'RANGE 1 8 3\nQ 2 6',
  step: '3',
  engine: 'live',
}).toString();
console.log(demo.href);
```

固定高度即可播放。若希望父页面根据内容高度调整 iframe，可让博客主题监听 `segtree-viz-height` 消息。把 `expectedOrigin` 换成可视化站点的来源，只填协议、域名和可选端口。示例同时校验消息来源窗口，并约束高度为有限正数。 [MDN `postMessage` 说明](https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage)

```javascript
const frame = document.getElementById('segtree-viz');
const expectedOrigin = 'https://blog.example.com';
window.addEventListener('message', (event) => {
  if (!frame || event.origin !== expectedOrigin || event.source !== frame.contentWindow) return;
  const { type, height } = event.data ?? {};
  if (type !== 'segtree-viz-height' || !Number.isFinite(height) || height < 1 || height > 3000) return;
  frame.height = String(Math.ceil(height));
});
```

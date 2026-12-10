---
layout: "section"
number: "03"
subtitle: "Lazy propagation"
prevPain: "朴素区间修改会一路扫到叶子，最坏退化到 O(n)。"
nextIdea: "完全覆盖时先给当前节点记账，必须深入时再下传。"
---

# 区间修改：懒标记与 `pushdown`

<!--
假设全区间统一加 2，问是否真要一个一个叶子改。停在根上、当场算出新总和，下面的账暂时记起来。
-->

---
layout: "two-cols"
chapter: "03 · 懒标记"
---

# 懒标记的直觉与不变式

`lazy[p]` 表示节点自己已计入、子孙尚待接收的统一增量。

```cpp
val[p] += (R - L + 1) * x;
lazy[p] += x;
```

若 $[1,3]$ 原和为 $6$，整体加 $2$，直接得到 $6+3\times 2=12$。

::right::

## 沿途下传，才能安全读子节点

<div class="callout tone-amber">

**不变式。** 当前节点真实区间和 = `val[p]` + 区间长度 × 严格祖先上待下传的增量之和。

</div>

- 祖先链没有待传标记，节点值就一定正确。
- 精确地说，节点值正确 $\iff$ 祖先待传增量之和为 $0$。正负标记也可能相抵。
- 节点自身的标记已经计入自己的 `val`。

<!--
把标记当作欠子节点的账，强调当前已入账。随后举 +2 与 −2 的相消例子，解释为什么精确条件看祖先增量之和。实作流程通过下传确保读取前祖先标记已经清零。
-->

---
layout: "two-cols"
class: "deck-demo deck-compact"
chapter: "03 · 懒标记"
---

# `pushdown` 与下传时机

```cpp
void pushdown(int p, int L, int R) {
    if (!lazy[p]) return;
    int m = (L + R) >> 1, t = lazy[p];
    val[p << 1] += (m - L + 1) * t;
    val[p << 1 | 1] += (R - m) * t;
    lazy[p << 1] += t;
    lazy[p << 1 | 1] += t;
    lazy[p] = 0;
}
void modify(int p, int L, int R,
            int ql, int qr, int x) {
    if (ql <= L && R <= qr) {
        val[p] += (R - L + 1) * x;
        lazy[p] += x;
        return;
    }
    pushdown(p, L, R);
    int m = (L + R) >> 1;
    if (ql <= m) modify(p*2,L,m,ql,qr,x);
    if (m < qr) modify(p*2+1,m+1,R,ql,qr,x);
    pushup(p);
}
```

::right::

<SegmentTreeExplorer mode="lazy" />

<div class="callout tone-red"><strong>铁律</strong> · 带懒标记时，但凡递归到儿子，先 <code>pushdown</code>。</div>

<!--
先让 2 号节点欠账。查 [2,3] 时，首先对 2 下传到 4、5，再为了进入 9 而对 4 下传到 8、9，即使 8 不在查询里也要接收标记。写操作回溯更新父和；读操作下传前后父和相同。
-->

---
layout: "default"
chapter: "03 · 懒标记"
---

# 工程化封装 · `pushup` 与 `apply`

重复代码对应两种不同的动作：由子节点重算，以及给某个区间直接记账。

````md magic-move
```cpp
val[p] = val[p << 1] + val[p << 1 | 1];

val[p] += (R - L + 1) * x;
lazy[p] += x;

val[p << 1] += (mid - L + 1) * lazy[p];
val[p << 1 | 1] += (R - mid) * lazy[p];
lazy[p << 1] += lazy[p];
lazy[p << 1 | 1] += lazy[p];
lazy[p] = 0;
```
```cpp
void pushup(int p) {
    val[p] = val[p << 1] + val[p << 1 | 1];
}

void apply(int p, int L, int R, int x) {
    val[p] += (R - L + 1) * x;
    lazy[p] += x;
}
```
```cpp
void pushup(int p) {
    val[p] = val[p << 1] + val[p << 1 | 1];
}
void apply(int p, int L, int R, int x) {
    val[p] += (R - L + 1) * x;
    lazy[p] += x;
}
void pushdown(int p, int L, int R) {
    if (!lazy[p]) return;
    int mid = (L + R) >> 1;
    apply(p << 1, L, mid, lazy[p]);
    apply(p << 1 | 1, mid + 1, R, lazy[p]);
    lazy[p] = 0;
}
```
````

<div class="callout tone-blue"><strong>下一步</strong> · 用翻页键看两次重构。<code>pushdown</code> 就是给两个儿子各做一次 <code>apply</code>。</div>

<!--
第一次推进强调抽取的两个函数语义不同；第二次推进强调 apply 的边界，左右区间长度分别由各自端点算出。改区间聚合类型时先想清这两个原语。
-->

---
layout: "two-cols"
class: "deck-compact deck-col-top deck-template"
chapter: "03 · 懒标记"
---

# 标准线段树模板

```cpp
#include <iostream>
using namespace std;
using ll = long long; constexpr int N = 500005;
ll a[N], val[4*N], lazy[4*N];
void pushup(int p) { val[p]=val[p*2]+val[p*2+1]; }
void apply(int p, int l, int r, ll x) {
    val[p] += (r-l+1)*x;
    lazy[p] += x;
}
void pushdown(int p,int l,int r) {
    if (!lazy[p]) return;
    int m=(l+r)/2;
    apply(p*2,l,m,lazy[p]);
    apply(p*2+1,m+1,r,lazy[p]);
    lazy[p]=0;
}
void build(int p,int l,int r) {
    lazy[p]=0;
    if (l==r) { val[p]=a[l]; return; }
    int m=(l+r)/2;
    build(p*2,l,m); build(p*2+1,m+1,r);
    pushup(p);
}
```

::right::

## 区间接口与入口

```cpp
ll query(int p,int l,int r,int ql,int qr) {
    if (ql<=l && r<=qr) return val[p];
    pushdown(p,l,r);
    int m=(l+r)/2; ll s=0;
    if (ql<=m) s+=query(p*2,l,m,ql,qr);
    return m<qr ? s+query(p*2+1,m+1,r,ql,qr) : s;
}
void modify(int p,int l,int r,int ql,int qr,ll x) {
    if (ql<=l && r<=qr) { apply(p,l,r,x); return; }
    pushdown(p,l,r);
    int m=(l+r)/2;
    if (ql<=m) modify(p*2,l,m,ql,qr,x);
    if (m<qr) modify(p*2+1,m+1,r,ql,qr,x);
    pushup(p);
}
int main() {
    int n,q; cin >> n >> q;
    for(int i=1;i<=n;++i) cin >> a[i];
    build(1,1,n);
    for(char op; q-- && cin >> op;) {
        int l,r; cin >> l >> r;
        if(op=='Q') cout << query(1,1,n,l,r) << '\n';
        else { ll x; cin >> x; modify(1,1,n,l,r,x); }
    }
}
```



<!--
左栏先说明 build 会重置旧标记，右栏 main 读取 n、q、数组，再读各项操作，端点都已初始化。点操作可用 l=r 的区间接口复用。模板使用 long long，以覆盖五十万项求和的常见范围。
-->

---
layout: "intermission"
---

<div class="eyebrow">Intermission</div>

# 课间休息

休息片刻。回来以后，我们会让这棵树保存历史。

<!--
停一下喝水。回场可以先问：什么时候可以更新完当前节点直接返回？听到完全覆盖，便自然接到下半场的代数条件。
-->

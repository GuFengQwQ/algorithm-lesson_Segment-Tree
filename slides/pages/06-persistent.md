---
layout: "section"
number: "06"
subtitle: "Persistent segment trees"
prevPain: "要查询第 l 到第 r 次修改的贡献，给每个前缀复制整棵树代价太高。"
nextIdea: "新版本只复制根到叶的路径，其余子树继续复用。"
---

# 可持久化线段树<br />（主席树）

<!--
参考原稿的玩笑，复制整棵树会被队友问内存。先介绍版本和版本之间的差分，再演示新版本为何只有一条链不同。
-->

---
layout: "two-cols"
chapter: "06 · 主席树"
---

# 主席树 · 前缀版本的差分

初始空树 $T_0$。做 $n$ 次单点加，然后回答 $q$ 次 `QUERY l r L R`。

$$
1\le l\le r\le n,\qquad 1\le L\le R\le 10^9
$$

$$
T_r.\mathrm{query}(L,R)
-
T_{l-1}.\mathrm{query}(L,R)
$$

前缀相减，留下第 $l$ 到第 $r$ 次修改对值域区间 $[L,R]$ 的贡献。

::right::

<div class="panel stack">
  <h2>一次修改只复制一条链</h2>
  <div><span class="badge tone-red">新建</span> 从根到目标叶的每个节点</div>
  <div><span class="badge tone-teal">复用</span> 每层未走方向的旧儿子指针</div>

<span class="badge tone-blue">访问</span> 一次新增或双根查询 $O(\log V)$

</div>

<div class="callout tone-blue">

$n+1$ 个根，至多 $O(n\log V)$ 个实际节点。

</div>

<!--
提醒 QUERY 有两对端点：小写 l,r 指操作编号，大写 L,R 指值域。问新旧版本能否共用没被改的右儿子，然后说明共享的前提是旧节点只读。
-->

---
layout: "default"
chapter: "06 · 主席树"
---

# 3D 交互主席树图谱

拖拽旋转 3D 视角 · 点击步进插入，观察实线新链与跨层复用边。

<PersistentTree3D />

<!--
按预设依次插入，第二步第一次复用已分配的左子树。切正视和俯视让学生辨认值域层与版本层。随后选 rt[1]、rt[3]，得到 10−3=7，即第 2、3 次插入的总贡献。
-->

---
layout: "two-cols"
class: "deck-compact"
chapter: "06 · 主席树"
---

# 双根同步递归

```cpp
void modify(int rt1, int &rt2, int L,
            int R, int pos, int x) {
    rt2 = ++tot;
    ls[rt2] = ls[rt1];
    rs[rt2] = rs[rt1];
    if (L == R) {
        v[rt2] = v[rt1] + x;
        return;
    }
    int m = L + (R - L) / 2;
    if (pos <= m)
        modify(ls[rt1],ls[rt2],L,m,pos,x);
    else
        modify(rs[rt1],rs[rt2],m+1,R,pos,x);
    v[rt2] = v[ls[rt2]] + v[rs[rt2]];
}
```

<div class="callout tone-teal">先复制两条儿子指针，再覆盖走过的那一条。</div>

::right::

## 覆盖节点返回两个版本的差

```cpp
long long query(int rt1,int rt2,int L,
                int R,int ql,int qr) {
    if (rt1 == rt2) return 0;
    if (ql<=L && R<=qr) return v[rt2]-v[rt1];
    int m=L+(R-L)/2; long long ans=0;
    if (ql<=m) ans+=query(
        ls[rt1],ls[rt2],L,m,ql,qr);
    if (m<qr) ans+=query(
        rs[rt1],rs[rt2],m+1,R,ql,qr);
    return ans;
}
```

```cpp
T.query(T.rt[l-1], T.rt[r],
        1, 1'000'000'000, L, R);
```

<div class="small muted">空节点 0 的两个儿子及和均为 0。</div>

<!--
左栏重点读 rs[rt2]=rs[rt1]。例如先插到右叶，再插到左叶，新版本右指针必须仍指向旧右叶。右栏 rt1==rt2 时两个指针共享整个子树，贡献自然为 0。调用用整数字面量，避免把浮点数传作右端点。
-->

---
layout: "two-cols"
chapter: "06 · 主席树"
---

# 主席树的边界与下一问

<div class="panel">

## 课后挑战 · 静态区间第 $k$ 小

给定 $[L,R]$ 与 $1\le k\le R-L+1$。把每个前缀建成值域频次版本，试着只比较左右子树的频次差。

</div>

- 前缀版本差分要求摘要可差分。区间最大值不能靠两个前缀最大值相减得到。
- 就地 `pushdown` 会改共享子节点，污染旧版本。

::right::

<figure class="panel figure-frame">
  <img src="/images/persistent-family.png" alt="原稿引用的 OI Wiki 可持久化数据结构家族列表" />
  <figcaption>可持久化数据结构家族 · 原稿所附 OI Wiki 列表</figcaption>
</figure>

<!--
说明“可差分”限制的是前缀差分这个用法。能做历史查询的持久化结构本身还可维护其他摘要。提问为什么常规 pushdown 危险：新旧根走向同一个孩子时，写它等于同时改了两个版本。
-->

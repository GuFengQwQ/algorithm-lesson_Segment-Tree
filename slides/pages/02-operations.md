---
layout: "section"
number: "02"
subtitle: "Point operations & range queries"
prevPain: "树已建好，但一次区间查询可能同时递归左右两支。"
nextIdea: "单点沿一条路径；区间查询只让端点所在的节点继续分裂。"
---

# 单点操作、区间查询与 $O(\log n)$ 证明

<!--
请同学先猜区间查询分叉后会不会扫完整棵树，再进入单点操作，建立“走几条路径”这一观察角度。
-->

---
layout: "two-cols-header"
chapter: "02 · 查询与复杂度"
---

# 单点查询与单点修改

::left::

## `query(pos)` · 到叶子取值

```cpp
int query(int p, int L, int R, int pos) {
    if (L == R) return val[p];
    int mid = (L + R) >> 1;
    if (pos <= mid)
        return query(p << 1, L, mid, pos);
    return query(p << 1 | 1, mid + 1, R, pos);
}
```

每层只选一个儿子。

::right::

## `modify(pos, x)` · 回来时重算

```cpp
void modify(int p, int L, int R, int pos, int x) {
    if (L == R) { val[p] += x; return; }
    int mid = (L + R) >> 1;
    if (pos <= mid)
        modify(p << 1, L, mid, pos, x);
    else modify(p << 1 | 1, mid + 1, R, pos, x);
    pushup(p);
}
```

<div class="callout tone-blue">单点修改 = 单点查询路径 + 回溯 <code>pushup</code>。</div>

<!--
用 pos=3 指出判断条件的主语永远是 pos，mid 用来分界。问修改后除了叶子还有谁的区间和变了，答案正好是路径上的祖先。
-->

---
layout: "two-cols"
class: "deck-demo"
chapter: "02 · 查询与复杂度"
---

# 区间查询 · 覆盖即返回

```cpp {all|2|5-6|7-9|10}
int query(int p, int L, int R, int ql, int qr) {
    if (ql <= L && R <= qr) return val[p];

    int mid = (L + R) >> 1, ans = 0;
    if (ql <= mid)
        ans += query(p << 1, L, mid, ql, qr);
    if (mid < qr)
        ans += query(p << 1 | 1, mid + 1, R, ql, qr);
    return ans;
}
```

从根调用，进入函数的区间一定相交。遇到完全覆盖就直接返回；部分相交才继续向下。

::right::

<SegmentTreeExplorer mode="query" />

<!--
先演示 [2,4]，请同学跟着绿色叶子读出 2+3+4。再换到 [1,4]，提醒 [1,3] 整段直接返回 6，它的子树不会被访问。用左右条件对照蓝色边界，返回结果按从左到右合并。
-->

---
layout: "two-cols"
chapter: "02 · 查询与复杂度"
---

# 为什么是 $O(\log n)$？

## 单点 · 只沿一条路径

每深入一层，下一段长度至多为 $\lceil len/2\rceil$。最长根叶路径有 $\lceil\log_2 n\rceil$ 条边。

<div class="callout tone-blue">

单点查、改均为 $O(1+\log n)$，通常简写为 $O(\log n)$。

</div>

::right::

## 区间 · 只让边界继续分裂

- 同层区间有序且两两不交。补齐较早终止的叶子后，它们拼成整个值域。
- 部分相交节点必包含 $ql$ 或 $qr$，同层至多有两个。
- 下一层至多访问 $2\times2=4$ 个节点。

<div class="panel stack small">
  <div><span class="badge tone-blue">边界</span> [1,3]　<span class="badge tone-blue">边界</span> [4,5]</div>
  <div class="muted">↓ 最多检查四个儿子</div>
  <div><span class="badge tone-blue">[1,2]</span> <span class="badge tone-green">[3,3]</span> <span class="badge tone-green">[4,4]</span> <span class="badge tone-neutral">[5,5] 剪枝</span></div>
</div>

所以总访问量为 $O(\log n)$。

<!--
重点是“部分相交”而非“访问”。同层可能有更多完全覆盖节点，但它们在这里就停。层内不交时，每个端点最多落在一个区间。示意仍用 [2,4]，四个孩子中实际访问三个。
-->

---
layout: "section"
number: "05"
subtitle: "Sparse segment trees"
prevPain: "值域到 10⁹ 时，静态树要预留近 4×10⁹ 个槽。"
nextIdea: "一次单点修改只走一条路径，沿路径按需分配节点。"
---

# 动态开点线段树

<!--
把数组当作全零且巨大。请大家先估 4e9 个 int 有多少字节，再注意更新一个点时根本不需要绝大多数区间。
-->

---
layout: "two-cols"
chapter: "05 · 动态开点"
---

# 从堆式数组到动态节点池

初始全零，支持 `ADD pos x` 与 `QUERY L R`。

$$
1\le pos,x\le 10^9,\qquad 1\le L\le R\le 10^9
$$

- 堆式静态树会预留约 $4\times10^9$ 槽。
- 动态池用 `ls[p]`、`rs[p]` 显式记录儿子。
- 空指针为 `0`，`v[0]=0` 是区间和的哨兵。

<div class="callout tone-amber">

空间 $O(q\log V)$。单点更新的最深路径至多 31 个节点，`50q` 只是课堂预留估算。

</div>

::right::

<div class="panel">
<h2>固定编号 vs 按需分配</h2>
<svg class="sparse-chart" viewBox="0 0 410 194" role="img" aria-label="静态完整树与只分配一条修改路径的动态树">
  <path d="M92 34L49 89 25 142 M49 89L71 142 M92 34L135 89 110 142 M135 89L158 142" fill="none" stroke="#BFDBFE" stroke-width="2"/>
  <g fill="#EFF6FF" stroke="#1D4ED8">
    <circle cx="92" cy="34" r="8"/><circle cx="49" cy="89" r="8"/><circle cx="135" cy="89" r="8"/>
    <circle cx="25" cy="142" r="7"/><circle cx="71" cy="142" r="7"/><circle cx="110" cy="142" r="7"/><circle cx="158" cy="142" r="7"/>
  </g>
  <path d="M310 34L266 89 288 142" fill="none" stroke="#1D4ED8" stroke-width="2"/>
  <path d="M310 34L354 89 M266 89L243 142" fill="none" stroke="#CBD5E1" stroke-dasharray="4 4"/>
  <g fill="#EFF6FF" stroke="#1D4ED8"><circle cx="310" cy="34" r="8"/><circle cx="266" cy="89" r="8"/><circle cx="288" cy="142" r="7"/></g>
  <g fill="#6B7280" font-size="11" text-anchor="middle"><text x="354" y="105">0</text><text x="243" y="162">0</text></g>
  <g fill="#14181F" font-size="13" text-anchor="middle"><text x="92" y="181">静态树</text><text x="310" y="181">首次更新后</text></g>
</svg>
</div>

<!--
让听众沿蓝线走一遍，空孩子不是数组下标推出来的，而是 0。一次点改最多访问 31 个点，复用已分配节点之后实际常更少；即使如此，也要把每个字段的字节数乘进去。
-->

---
layout: "two-cols"
chapter: "05 · 动态开点"
---

# 动态开点 · 改会分配

```cpp
void modify(int &p, int L, int R,
            int pos, int x) {
    if (!p) p = ++tot;
    if (L == R) { v[p] += x; return; }

    int mid = L + (R - L) / 2;
    if (pos <= mid)
        modify(ls[p], L, mid, pos, x);
    else modify(rs[p], mid+1, R, pos, x);
    v[p] = v[ls[p]] + v[rs[p]];
}
```

引用让分配结果写回根或父节点的儿子指针。

::right::

## 查遇到空节点就返回

```cpp
long long query(int p, int L, int R,
                int ql, int qr) {
    if (!p) return 0;
    if (ql <= L && R <= qr) return v[p];

    int mid = L + (R - L) / 2;
    long long ans = 0;
    if (ql <= mid)
        ans += query(ls[p], L, mid, ql, qr);
    if (mid < qr)
        ans += query(rs[p], mid+1, R, ql, qr);
    return ans;
}
```

<div class="callout tone-red">

**算字节数。** 2 个 `int` 儿子 + 1 个 `long long` 和，$50q$ 个点、$q=5\times10^5$ 时约 400 MB。

</div>

<!--
查询的返回类型必须是数值类型；在题设 x≤10^9 且允许多次加到同一点时，int 不够，故节点和和 query 都用 long long。用固定大小的池，可安全把儿子编号按引用传下去。查询既不分配也不需要 pushup。
-->

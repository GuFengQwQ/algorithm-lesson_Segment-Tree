---
layout: "section"
number: "07"
subtitle: "Permanent tags"
prevPain: "就地把标记下传给共享儿子，会污染旧版本。"
nextIdea: "标记留在当前节点；查询沿途累加应承担的那部分。"
---

# 标记永久化

<!--
指出也可以复制需要下传的儿子，但这节选另一种方案：在可加场景里，既然可以沿途算，就没必要传标记。
-->

---
layout: "default"
chapter: "07 · 标记永久化"
---

# 标记永久化 · 两种查询形态

<PermanentTagViz />

区间查的交集长度为 $len=\min(R,qr)-\max(L,ql)+1$（仅在相交节点计算）。

<details class="basic-query">
<summary @pointerdown.stop @click.stop @keydown.stop>基础版双根单点查询代码</summary>

```cpp
long long query(int rt1,int rt2,int L,int R,int pos) {
    long long here = tag[rt2] - tag[rt1];
    if (L == R) return here;
    int mid = L + (R-L)/2;
    if (pos <= mid)
        return here + query(ls[rt1], ls[rt2], L, mid, pos);
    return here + query(rs[rt1], rs[rt2], mid+1, R, pos);
}
```

</details>

<!--
基础版先修改 [1,3] 加 5，路径 [1,4]→[1,2]→[2,2] 只累加到 5。满血版则观察每步交集条：完全覆盖返回该点 val，部分相交记上本点 tag 按交集长度的贡献。需要时展开基础版代码，沿路的两个根各走自己的儿子。
-->

---
layout: "two-cols"
class: "deck-compact"
chapter: "07 · 标记永久化"
---

# 满血版主席树 · 区间改查

```cpp
void modify(int rt1,int &rt2,int L,int R,
            int ql,int qr,long long x) {
    rt2=++tot;
    ls[rt2]=ls[rt1]; rs[rt2]=rs[rt1];
    v[rt2]=v[rt1]; tag[rt2]=tag[rt1];
    int len=min(R,qr)-max(L,ql)+1;
    v[rt2]+=len*x;
    if (ql<=L && R<=qr) {
        tag[rt2]+=x;
        return;
    }
    int m=L+(R-L)/2;
    if (ql<=m)
        modify(ls[rt1],ls[rt2],L,m,ql,qr,x);
    if (m<qr)
        modify(rs[rt1],rs[rt2],m+1,R,ql,qr,x);
}
```

<div class="callout tone-amber">相交就更新和；完全覆盖再增加永久标记。</div>

::right::

## `query` · 部分相交沿途累加

```cpp
long long query(int rt1,int rt2,int L,int R,
                int ql,int qr) {
    if (rt1==rt2) return 0;
    if (ql<=L && R<=qr) return v[rt2]-v[rt1];
    int len=min(R,qr)-max(L,ql)+1;
    auto ans=len*(tag[rt2]-tag[rt1]);
    int m=L+(R-L)/2;
    if (ql<=m)
        ans+=query(ls[rt1],ls[rt2],L,m,ql,qr);
    if (m<qr)
        ans+=query(rs[rt1],rs[rt2],m+1,R,ql,qr);
    return ans;
}
```

<div class="callout tone-green">完全覆盖返回该节点的和差，自己的标记已计入。</div>

<!--
定义 v[y] 是节点自身及其后代记录的合计，严格祖先的永久标记另算。查询全覆盖时返回 v 的差；部分覆盖时本节点只有 tag 能直接分摊给交集。注意左右递归都各用两个版本的对应儿子。
-->

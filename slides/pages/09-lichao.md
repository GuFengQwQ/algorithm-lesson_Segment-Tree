---
layout: "section"
number: "09"
subtitle: "Li Chao segment tree"
prevPain: "目标换成：很多线段里，谁在给定横坐标处最高？"
nextIdea: "节点保留中点更优的线段，另一条至多递归一侧。"
---

# 李超线段树

<!--
提醒大家，从“合并孩子的区间和”切换到“维护一次函数的上包络”。每个节点保留一条候选线，单点查询沿途比较。
-->

---
layout: "two-cols"
class: "deck-demo"
chapter: "09 · 李超树"
---

# 李超线段树 · 几何原理

- 插入定义域为 $[L,R]$ 的一次函数，耗时 $O(\log^2 V)$。
- 查询点 $k$ 处取值最大者，同值取最小编号，耗时 $O(\log V)$。

<div class="panel stack lichao-rules">

<span class="badge tone-green">保留</span> 先让中点更优的线段为 $g$。

<span class="badge tone-red">仅左</span> 若 $f(l)>g(l)$，只考虑左儿子。

<span class="badge tone-red">仅右</span> 若 $f(r)>g(r)$，只考虑右儿子。

<span class="badge tone-teal">停止</span> 两端都不优，就无需下传。

</div>

差 $f-g$ 仍为一次函数。中点不优时，至多一端严格占优。

::right::

<LiChaoTreeViz />

<!--
先展示一侧相交再展示两端都被压制，让学生自己猜被换下的直线去哪。查询答案是点 k 在这些覆盖线段中取到的最高值。若中点或端点同值，编号版统一使用带编号的比较器。
-->

---
layout: "two-cols"
class: "deck-compact"
chapter: "09 · 李超树"
---

# 李超线段树 · 保存胜者再退出

```cpp
struct func {
    long long a,b;
    long long val(int x) const { return a*x+b; }
};
void update(int p,int L,int R,func f) {
    if (!vis[p]) {
        vis[p]=true; lazy[p]=f; return;
    }
    int m=L+(R-L)/2;
    func g=lazy[p];
    if (f.val(m)>g.val(m)) swap(f,g);
    lazy[p]=g;
    if (L==R) return;
    if (f.val(L)>g.val(L))
        update(2*p,L,m,f);
    else if (f.val(R)>g.val(R))
        update(2*p+1,m+1,R,f);
}
```

<div class="callout tone-red"><code>lazy[p]=g;</code> 在叶子返回之前，保住交换后的胜者。</div>

::right::

## 标准区间插入与沿路径取最大值

```cpp
void modify(int p,int L,int R,int ql,int qr,func f) {
    if (ql<=L && R<=qr) { update(p,L,R,f); return; }
    int m=L+(R-L)/2;
    if (ql<=m) modify(2*p,L,m,ql,qr,f);
    if (m<qr) modify(2*p+1,m+1,R,ql,qr,f);
}
long long query(int p,int L,int R,int pos) {
    auto ans=vis[p]?lazy[p].val(pos):LLONG_MIN;
    if (L==R) return ans;
    int m=L+(R-L)/2;
    auto sub=pos<=m?query(2*p,L,m,pos)
                   :query(2*p+1,m+1,R,pos);
    return max(ans,sub);
}
```

标准区间有 $O(\log V)$ 个；每个再下传至多 $O(\log V)$ 层。编号版在每处比较时统一按“值大优先、同值编号小优先”。

<!--
用只有一个点、先存 1 后插 2 的反例说明修复。标记保存后才能在叶子退出。代码返回最大值，空位置返回 LLONG_MIN；编号版可比较 (value,-id)，中点、端点和查询都使用同一顺序。假定函数值落在 long long 范围内。
-->

---
layout: "default"
chapter: "全课复盘"
---

# 全课复盘 · 六种线段树形态

<table class="deck-table">
<thead><tr><th>形态</th><th>解决痛点</th><th>单次操作时间</th><th>节点空间</th><th>核心技巧</th></tr></thead>
<tbody>
<tr><td>基础线段树</td><td>一维区间改查</td><td>改 / 查 O(log n)</td><td>O(n)</td><td>区间分层、懒标记</td></tr>
<tr><td>动态开点</td><td>值域大、点改稀疏</td><td>改 / 查 O(log V)</td><td>O(u log V)</td><td>节点池与空哨兵</td></tr>
<tr><td>主席树</td><td>历史版本与前缀差分</td><td>改 / 查 O(log V)</td><td>O(u log V)</td><td>路径复制、共享子树</td></tr>
<tr><td>标记永久化</td><td>持久化区间改查</td><td>改 / 查 O(log V)</td><td>O(u log V)</td><td>交集缩放、沿途累计</td></tr>
<tr><td>树套树</td><td>矩形加、矩形求和</td><td>改 / 查 O(log n log m)</td><td>O(n + u log n log m)</td><td>内外两层永久标记</td></tr>
<tr><td>李超树</td><td>单点处最优一次函数</td><td>插 O(log² V) / 查 O(log V)</td><td>O(V)</td><td>保留中点胜者</td></tr>
</tbody>
</table>

<p class="small muted">u 为修改次数；V 为整数值域或定义域大小。空间为课堂实现的上界。</p>

<div class="callout tone-green">

**课后挑战：静态区间第 $k$ 小。** 当左子树的两个版本频次差小于 $k$，去右子树时该怎样更新 $k$？　<span class="badge tone-blue">Q&amp;A</span>

</div>

<!--
复盘时按瓶颈倒推工具：稀疏选动态开点，历史选路径复制，区间修改不想下传就考虑永久标记。最后只留第 k 小的分支问题给大家；答案是去右边前减去左边的频次差。
-->

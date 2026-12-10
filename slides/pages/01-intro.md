---
layout: "cover"
---

<div class="eyebrow">算法竞赛 · 区间数据结构</div>

# 线段树专题

## 从基础区间维护到可持久化与李超树

<p class="cover-deck">平衡时间复杂度的分治艺术</p>

<span class="badge tone-blue">C++17</span> <span class="badge tone-teal">九章 · 现场交互演示</span>

<!--
从上一堂 STL 课的“平衡时间复杂度”提问开场：一次查和一次改都很频繁时，能不能让两者都够快？右边这棵树会跟着我们一路升级。全课例子统一用闭区间。
-->

---
layout: "default"
chapter: "课程路线"
---

# 全景路线图

每当旧结构遇到一个瓶颈，就多保留一条信息，或改一种组织方式。

<div class="roadmap">
  <section class="roadmap-group">
    <h2>上半场 · 基础区间维护</h2>
    <div class="roadmap-item panel"><span>01</span><div><strong>前缀和改得慢 → 区间分层</strong><small>递归建树与堆式编号</small></div></div>
    <div class="roadmap-item panel"><span>02</span><div><strong>查询会分叉 → 只追两条边界</strong><small>单点路径与区间覆盖</small></div></div>
    <div class="roadmap-item panel"><span>03</span><div><strong>修改会扫到叶 → 用标记记账</strong><small>懒标记与下传</small></div></div>
  </section>
  <div class="route-break">课间休息<br>01–03 → 04–09</div>
  <section class="roadmap-group">
    <h2>下半场 · 扩展数据、版本与维度</h2>
    <div class="roadmap-item panel"><span>04</span><div><strong>能维护什么？ → 结合律与标记作用</strong></div></div>
    <div class="roadmap-item panel"><span>05</span><div><strong>值域太大 → 动态开点</strong></div></div>
    <div class="roadmap-item panel"><span>06</span><div><strong>要查历史 → 主席树路径复制</strong></div></div>
    <div class="roadmap-item panel"><span>07</span><div><strong>下传会改旧版本 → 标记永久化</strong></div></div>
    <div class="roadmap-item panel"><span>08</span><div><strong>区间变成矩形 → 树套树</strong></div></div>
    <div class="roadmap-item panel"><span>09</span><div><strong>数值变成直线 → 李超树上包络</strong></div></div>
  </section>
</div>

<!--
前半场解决一个原题，后半场每次只换一个条件。到李超树会出现一次思路转折：目标变为单点最优函数。讲完第 03 章停下来让大家休息。
-->

---
layout: "two-cols"
chapter: "引入 · 时间复杂度"
---

# 引入 · 三种操作

长度为 $n$ 的数组，共 $q$ 次操作。

| 操作 | 含义 |
| --- | --- |
| `Q L R` | 求区间 $[L,R]$ 的元素和 |
| `Add pos x` | 令第 $pos$ 项加 $x$ |
| `Range L R x` | 令 $[L,R]$ 内每一项加 $x$ |

$$
1\le n,q\le 5\times10^5
$$

::right::

## 前缀和在哪一步失效？

令 $s_i=\sum_{j=1}^{i}a_j$，区间和为 $s_R-s_{L-1}$，只需 $O(1)$。

<div class="panel">

只改 $a_{pos}$，也要同步更新所有下标在 $[pos,n]$ 的前缀和。

</div>

<div class="callout tone-red">

**瓶颈在修改。** 最坏一次 $O(n)$，总计 $O(nq)$。

</div>

<!--
先只给 Q，让同学用前缀和秒答。再给 Add 1 x，追问哪一个前缀不受影响。最后揭晓 Range，把“改得快一点”提升为查询和修改要同时快。
-->

---
layout: "default"
chapter: "引入 · 时间复杂度"
---

# 平衡时间复杂度

回到 STL 课上的做法。让特别快的一方付出一点代价，换取另一方更大的收益。

<ComplexityBalanceViz />

<!--
先选十的三次方，再拉到五十万，观察线段树两种操作的条都很短。图估的是查询与区间修改各占一半的量级；分块指带整块标记、边角逐点处理的实现。关于卡常是课堂经验，仍看数据和实现。
-->

---
layout: "section"
number: "01"
subtitle: "Construction & indexing"
prevPain: "改一个元素，后面整排前缀都要跟着改。"
nextIdea: "用平衡二叉树分层缓存区间信息。"
---

# 线段树的建立与二叉树表示

<!--
先问只改 a[1] 时能否少维护一些东西。把“所有前缀”换成“每层一条祖先路径”，自然引出均分。
-->

---
layout: "two-cols"
chapter: "01 · 建树"
---

# 结构与堆式编号

根节点编号为 $1$，保存 $[1,n]$。设 $mid=\lfloor(L+R)/2\rfloor$。

<div class="panel">

左区间 $[L,mid]$ → `p << 1`  
右区间 $[mid+1,R]$ → `p << 1 | 1`

</div>

- 偶数长度时两边等长。
- 奇数长度时左边恰好多一个元素。
- 实际节点数 $2n-1$，堆式编号可能留空。

<div class="callout tone-blue">

**为什么开 $4n$？** 深度最多 $h=\lceil\log_2 n\rceil$，编号不超过 $2^{h+1}-1$；对 $n\ge2$ 可得上界 $4n-5$。

</div>

::right::

<figure class="panel figure-frame">
  <img src="/images/segtree-structure.png" alt="原稿中五个元素的线段树与堆式编号" />
  <figcaption>九个节点，编号 1 到 9。根区间 [1,5] 左长右短。</figcaption>
</figure>

<!--
用图指出编号由父编号决定，不依赖遍历先后。若 n 不是二的幂，2^h ≤ 2(n−1)；若 n 是二的幂且 n≥2，最大编号 2n−1 ≤ 4n−5。n=1 只要根。4n−5 是上界，不要求每个 n 都取到。
-->

---
layout: "two-cols"
class: "deck-demo"
chapter: "01 · 建树"
---

# 递归建树与 `pushup`

```cpp {all|2-4|6-8|9}
void build(int p, int L, int R) {
    if (L == R) {
        val[p] = a[L];
        return;
    }
    int mid = (L + R) >> 1;
    build(p << 1, L, mid);
    build(p << 1 | 1, mid + 1, R);
    val[p] = val[p << 1] + val[p << 1 | 1];
}
```

先走到叶子，再用两个已就绪的儿子更新父节点。对 $n$ 个叶子的满分叉二叉树，建树时间为 $O(n)$。

::right::

<SegmentTreeExplorer mode="build" />

<!--
先点几次组件跟着 DFS 找到 a[1]。用键盘推进代码高亮看叶子赋值、左右递归和回溯。再切到原版动画，一句话归纳 pushup：儿子可信，用它们重算父节点。
-->

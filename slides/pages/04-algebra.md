---
layout: "section"
number: "04"
subtitle: "Algebra of aggregation"
prevPain: "区间和能维护；换成最长连续段或区间最值，还能用同一招吗？"
nextIdea: "先找可结合的区间摘要，再检查标记如何作用于合并。"
---

# 线段树的代数本质

<!--
线段树负责把区间拆成有序块，真正变化的是每个块内摘要与操作。请同学找出区间和里哪些结论依赖加法特性。
-->

---
layout: "two-cols"
chapter: "04 · 代数"
---

# 两条核心代数性质

## ① 合并满足结合律

$$
(a\oplus b)\oplus c = a\oplus(b\oplus c)
$$

树形只改变括号位置。合并保留从左到右的次序，**无需交换律与逆元**。

<div class="callout tone-blue">

字符串拼接满足结合律。改变合并顺序会改变字符串。

</div>

::right::

## ② 区间标记与合并相容

$$
f(a\oplus b)=f(a)\oplus f(b)
$$

<div class="panel algebra-diagram" role="img" aria-label="对父区间施加标记与先对子区间施加再合并得到相同结果">
  <span class="badge tone-blue">子区间 a、b</span><span>⟶ 合并</span><span class="badge tone-blue">a ⊕ b</span>
  <span>↓ 分别施加 f</span><span></span><span>↓ 施加 f</span>
  <span class="badge tone-amber">f(a)、f(b)</span><span>⟶ 合并</span><span class="badge tone-green">相同结果</span>
</div>

求和需要把长度放进摘要：$(s,\ell)\mapsto(s+\ell x,\ell)$。连续两次标记按施加顺序复合。

<!--
先用字符串拼接证明交换律不是必要条件。右栏要补一句：如果摘要只存裸和，区间加没有足够信息；把长度加入状态后，等式两边的增量都是 (len_a+len_b)x。
-->

---
layout: "default"
chapter: "04 · 代数"
---

# 常见可维护信息速查

<table class="deck-table">
<thead><tr><th>区间摘要</th><th>常见区间修改</th><th>合并与标记要点</th></tr></thead>
<tbody>
<tr><td>区间和</td><td>区间加、赋值、仿射变换</td><td><span class="badge tone-amber">复合顺序</span> 先施加旧标记、再施加新标记；加法乘区间长度。</td></tr>
<tr><td>区间最值</td><td>加、赋值、非负数乘</td><td><span class="badge tone-red">乘负数</span> 最大与最小互换，需要同时记录两者。</td></tr>
<tr><td>区间异或和</td><td>赋值、异或</td><td><span class="badge tone-amber">奇偶性</span> 整段异或同一个值，只有奇数长度影响摘要。</td></tr>
<tr><td>最大公约数 / 最小公倍数</td><td>赋值、整段同乘正整数</td><td><span class="badge tone-red">区间加</span> 单靠原摘要一般无法更新。</td></tr>
<tr><td>0/1 连续段</td><td>0/1 互换、赋值</td><td><span class="badge tone-amber">成对维护</span> 两种数字的前缀、后缀、最长连续段。</td></tr>
<tr><td>最大子段和</td><td>赋值</td><td><span class="badge tone-green">非空约定</span> 全部赋成负数时，答案是单个元素。</td></tr>
</tbody>
</table>

<div class="callout tone-blue">

合并公式先写清楚，再决定摘要里还要保留哪些字段。

</div>

<!--
抽查两个例子：异或两次抵消；最大子段和需要总和、最大前缀、最大后缀和最大子段。对 gcd/lcm，统一乘正整数可直接作用于摘要，但一般区间加要换表示或补字段。
-->

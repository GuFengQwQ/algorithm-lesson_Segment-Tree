---
layout: "section"
number: "08"
subtitle: "Segment trees of segment trees"
prevPain: "一维闭区间升级为二维矩形，要同时限制 x 和 y。"
nextIdea: "外层按 x 分解，每个外层节点再用内层树维护 y。"
---

# 树套树：二维区间维护

<!--
先把矩形投影到 x，得到少量标准区间。然后每个外层节点都问一次 y，把一维查询自然变成两层。
-->

---
layout: "two-cols"
class: "deck-compact deck-wide-code deck-col-top"
chapter: "08 · 树套树"
---

# 树套树 · 双重永久标记

<TreeOfTrees2DViz />

相交时，对内层 `val` 树的 $[ql_2,qr_2]$ 加上 $x\cdot len_x$。完全覆盖再更新 `tag` 树。

每次改查 $O(\log n\log m)$。内层池经验值 `M*150`，应按题目核算节点数和字节数。

::right::

<script setup>
import { ref } from 'vue'
const layer = ref('inner')
</script>

## 内外两层均沿交集长度累加

<div class="code-switch" @keydown.stop>
  <button :aria-pressed="layer === 'inner'" @pointerdown.stop @click.stop="layer = 'inner'">内层 Y · 改与查</button>
  <button :aria-pressed="layer === 'outer'" @pointerdown.stop @click.stop="layer = 'outer'">外层 X · 改与查</button>
</div>

<div v-show="layer === 'inner'">

```cpp
struct I { int l,r; };
int len(I a,I b) {
    return max(0,min(a.r,b.r)-max(a.l,b.l)+1);
}
I lc(I a){ return {a.l,(a.l+a.r)/2}; }
I rc(I a){ return {lc(a).r+1,a.r}; }
void modify_in(int &p,I a,I y,ll x) {
    int k=len(a,y); if(!k) return;
    if(!p) p=++tot;
    v[p]+=x*k;
    if(k==a.r-a.l+1){tag[p]+=x;return;}
    modify_in(ls[p],lc(a),y,x);
    modify_in(rs[p],rc(a),y,x);
}
ll query_in(int p,I a,I y) {
    if (!p) return 0;
    int k=len(a,y); if(!k) return 0;
    if(k==a.r-a.l+1) return v[p];
    return k*tag[p]+query_in(ls[p],lc(a),y)
                   +query_in(rs[p],rc(a),y);
}
```

</div>

<div v-show="layer === 'outer'">

```cpp
void modify(int p,I a,I x,I y,ll w) {
    int k=len(a,x); if(!k) return;
    modify_in(v_rt[p],{1,m},y,w*k);
    if(k==a.r-a.l+1){
        modify_in(tag_rt[p],{1,m},y,w); return;
    }
    modify(2*p,lc(a),x,y,w); modify(2*p+1,rc(a),x,y,w);
}
ll query(int p,I a,I x,I y) {
    int k=len(a,x); if(!k) return 0;
    if(k==a.r-a.l+1) return query_in(v_rt[p],{1,m},y);
    return k*query_in(tag_rt[p],{1,m},y)
           +query(2*p,lc(a),x,y)+query(2*p+1,rc(a),x,y);
}
```

</div>

<!--
原稿缺的那句是：对内层 val 树将 [ql₂,qr₂] 加上 x·len，其中 len 是外层交集长度。全覆盖再向内层 tag 树加 x 并停止。指着 [1,4] 与 [2,2] 的差别：前者只有 val，后者两棵都有。两棵树都从固定节点池分配，ll 是 long long。
-->

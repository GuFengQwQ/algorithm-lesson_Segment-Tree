# 线段树

## 引入

我们平时（不大）可能会遇到这样的问题：  
（但是可以将题目转换之后得到）

给你一个长度为 $n$ 的数组，另外有 $q$ 次查询，每一个查询为以下格式：

- $Q$ $L$ $R$ ——查询数组中 $[L,R]$ 范围的元素之和
- $Add$ $pos$ $x$ ——将数组中第 $pos$ 个元素加上 $x$
- $Range$ $L$ $R$ $x$ ——将数组中区间 $[L,R]$ 的所有元素都加上 $x$

其中，数据范围是 $1 \le n,q \le 5*10^5$ 

如果只有第一个查询操作，那么这个实现显然是非常简单的，我们只需要做一个前缀和就可以了，每一次我们只需要 $O(1)$ 就可以回答查询

但是现在问题来了，我们还需要维护这两个修改操作，简单思考一下发现，如果我们每一次修改都去修改前缀和，我们会需要修改所有包含第 $pos$ 个元素的前缀和

也就是对于 $[pos,n]$ 这个区间的所有前缀和值，它们都要加上 $x$ ，这显然不符合我们做前缀和的初衷了

因为虽然回答查询的时间复杂度是 $O(1)$ ，但是处理修改的最坏时间复杂度依旧是 $O(n)$ 的，总时间复杂度最坏就来到了 $O(nq)$

如果听过我的 STL授课，我应该讲过一个自己总结的 "平衡时间复杂度" 的概念，就可以发现，在这里，我们有一个 $O(1)$ 的查询和一个 $O(n)$ 的修改（瓶颈），我们是否能够牺牲一点查询，将查询和修改都做到 $O(\sqrt n)$ 甚至 $O(\log n)$ 呢？

答案是，两者都是可以的

我们可以通过分块数组将查询和修改优化到 $O(\sqrt n)$ ，但是分块更趋向于乱搞卡常做法，比赛中基本不会用到，麻烦并且时间复杂度也不优（通常会被卡），原理也很简单，我们不会讲解，可以自行了解

而另一种则是线段树，使用线段树我们可以把这道题的查询和修改都优化到 $O(\log n)$，而这正是我们今天要讲解的内容

## 线段树的建立

线段树是一颗平衡二叉树，它的每一个节点都存储一段区间（也就是线段）的信息

- 线段树的根节点存储整个区间 $[1,n]$ 的信息
- 对于线段树的任意非叶子节点，假设它存储的区间为 $[L,R]$ ，我们设它的区间中点为 $mid=\lfloor {\frac {L+R} 2}\rfloor$，则它的左右儿子存储的分别是区间 $[L,mid],[mid+1,R]$ 的信息

<!-- 可以发现在偶数情况下，左节点对应的区间长度与右节点相同，否则恰好比右节点多1 -->

![alt text](image.png)


如何使用给出的数组建立线段树？我们通常考虑从根节点 $1$ 开始，递归地进行

我们在建树的时候，通常不会显式建出节点和边，而是使用数组模拟二叉树，通过一些二进制的技巧为每一个节点赋予一个节点编号：

- 根节点编号为1
- 对于任意编号为 $p$ 的非叶子节点，它的左儿子编号为 $p*2$ ，右儿子的编号为 $p*2+1$

思考一下可以发现，这样生成的节点编号必定不会重复，且节点编号在错误写法 + corner case 下最大为 $n*4-5$ ，因此我们通常给线段树开 $n*4$ 的空间

```cpp
int a[n+1];//给定数组
for(int i=1;i<=n;i++) cin >> a[i];
int val[n<<2];
void build(int p,int L,int R){//节点编号，当前节点存储区间的左端点，当前节点存储区间的右端点
    if(L==R){//到达叶子节点
        val[p]=a[L];
        return;
    }
    int mid=(L+R)>>1;
    build(p<<1,L,mid),build(p<<1|1,mid+1,R);
    val[p]=val[p<<1]+val[p<<1|1];//当前节点的和等于下面两个节点的和
}

```

注意了，这里的 `val[p]=val[p<<1]+val[p<<1|1]` 也很关键，我们管这个操作叫作"pushup"，在进行这个操作的时候，我们认为两个儿子节点的值是正确的，而当前节点的值可能是过时的/未定义的，所以我们使用两个儿子节点的值更新当前节点的值

![alt text](DM_20261207172212_001.webp)

## 如何在线段树上做单点修改、单点查询

### 查询

我们自顶向下递归，如果我们要查询的点 $pos \le mid(= \lfloor \frac {L+R} 2 \rfloor)$ 我们就递归查询左儿子，反之则查询右儿子，直到叶子节点，此时节点存储的区间一定是 $[pos,pos]$ 也就是 $pos$ 单点的值，返回这个值即可

```cpp
int query(int p,int L,int R,int pos){
    if(L==R){
        return val[p];
    }
    int mid=(L+R)>>1;
    if(pos<=mid) return query(p<<1,L,mid,pos);
    else return query(p<<1|1,mid+1,R,pos);
}

```

### 修改

类似的步骤，我们递归到叶子之后，给叶子节点的值加上要增加的值 $x$ ，然后返回的过程中，我们不断做 pushup操作，使用儿子节点的值更新路径上的节点，就可以完成单点修改

```cpp
void modify(int p,int L,int R,int pos,int x){
    if(L==R){
        val[p]+=x;
        return;
    }
    int mid=(L+R)>>1;
    if(pos<=mid) modify(p<<1,L,mid,pos,x);
    else modify(p<<1|1,mid+1,R,pos,x);
    val[p]=(val[p<<1]+val[p<<1|1]);
}

```

## 如何做区间查询

简单来说就是，我们从根节点向下递归，如果某一个节点完全被我们的查询区间 $[ql,qr]$ 覆盖，则直接返回该节点的值，否则分情况继续递归，具体实现如下


```cpp
int query(int p,int L,int R,int ql,int qr){
    if(L>=ql&&R<=qr){
        //当前区间已经完全被包含在了查询区间内
        return val[p];
    }
    int mid=(L+R)>>1;
    if(mid<ql) return query(p<<1|1,mid+1,R,ql,qr);
    //左儿子的区间完全不在查询的区间内，则直接退出
    else if(mid>=qr) return query(p<<1,L,mid,ql,qr);
    //右儿子的区间同理
    else return query(p<<1,L,mid,ql,qr)+query(p<<1|1,mid+1,R,ql,qr);
    //左右儿子的区间都有部分在查询区间内，我们将查询到的结果按照pushup的方法合并
}

```

## 单点查询/修改，区间查询的时间复杂度

区间修改涉及到了线段树的精髓，那就是懒标记和pushdown操作  
在讲解懒标记之前，我想先分析一下为什么之前的单点修改/查询和区间查询可以做到 $O(\log n)$的时间复杂度

我们注意到对于一个线段树的节点 $p$ ，如果它存储的区间长度是 $len$ ，那么它的子节点存储的区间长度为 $\lceil \frac {len} 2 \rceil$ ,那么既然这样，每往下一层，线段树的节点存储的区间长度都会减半，所以线段树的深度是 $O(\log_2 n)$的

在单点查询或者单点修改的时候，我们只会访问从线段树根节点到线段树某一个叶子节点的一段路径，这段路径的长度等于这片叶子的深度，又因为叶子的深度是 $O(\log n)$ 的，所以单点查询/修改的复杂度是 $O(\log n)$

在区间查询的时候，情况要稍微复杂一些

我们在查询的时候，会产生三种情况：

- 完全覆盖：节点被 $[ql,qr]$ 完全覆盖，直接返回
- 部分相交：节点要么向左右中的一侧递归，要么向两个儿子节点都递归查询

我们注意到，线段树同一层的节点存储的区间 $[l_1,r_1],[l_2,r_2],\dots,[l_m,r_m]$ 是两两不相交且紧密相连拼接成 $[1,n]$ 的，而部分相交的节点，必然要包含查询区间 $[ql,qr]$ 的至少一个端点，因此我们发现这样的部分相交节点在同一层中至多产生两个，会向下递归访问至多 $2 \cdot 2=4$ 个节点

所以我们在线段树的每一层中，都只会访问至多 $4$ 个节点，又因为线段树的深度是 $O(\log n)$ 的，所以区间查询的时间复杂度也是 $O(\log n)$ 的

## 区间修改

### 懒标记

我们如果每一次区间修改，都递归到所有我们应该修改的节点进行修改，时间复杂度又会变成 $O(n)$ ，那么这里就需要我们使用懒标记进行优化了

```cpp
int val[n<<2],lazy[n<<2];//比之前新增一个懒标记数组
```

所谓懒标记，就是我们在当前节点 $p$ 被修改区间完全覆盖的情况下，我们打一个标记 `lazy[p]+=x`，表示 **这个子树内部的节点全部需要增加 `x` ，但是我们当前偷懒只修改了当前这一个节点**

```cpp
val[p]+=(R-L+1)*x;//因为是区间和，别忘了乘上区间长度
lazy[p]+=x;//要给整个区间加上 x
```

在区间修改的时候，我们先按照区间查询的方式向下递归，我们如果遇到了被完全覆盖的节点，我们就对当前区间进行修改，并且给当前节点的懒标记加上修改的值并且返回

否则，由于我们需要保证我们访问到的节点维护的信息都是正确的，我们需要将（如果有）当前已有的懒标记向子节点下传一层

然后，我们只要递归修改即可，我们发现这样操作的时间复杂度是和查询完全相同的

```cpp

void modify(int p,int L,int R,int ql,int qr,int x)
{
    if(L>=ql&&R<=qr){
        val[p]+=(R-L+1)*x;
        lazy[p]+=x;
        return;
    }
    /*
    递归修改，递归方式和区间查询完全相同
    */
    val[p]=val[p<<1]+val[p<<1|1];
}

```

我们只加上懒标记，操作一次之后，我们会发现，对于一个节点，如果它的所有祖先节点上都没有懒标记，那么它存储的信息一定是正确的，反之，存储的值则是过时或者未定义的，那么如果我们还要区间查询，我们如何保证之后访问的节点的信息正确呢？

### pushdown

为了解决这样的问题，我们通过对于我们访问到的每一个需要向下递归的节点做pushdown操作，来保证它的儿子节点值的正确性

```cpp
void pushdown(int p,int L,int R){
    if(lazy[p]!=0){
        int mid=(L+R)>>1;
        //更新子节点的值
        val[p<<1]+=lazy[p]*(mid-L+1);
        val[p<<1|1]+=lazy[p]*(R-mid);
        //将懒标记下传到子节点
        lazy[p<<1]+=lazy[p];
        lazy[p<<1|1]+=lazy[p];
        lazy[p]=0;
    }
}

void modify(int p,int L,int R,int ql,int qr,int x)
{
    if(L>=ql&&R<=qr){
        val[p]+=(R-L+1)*x;
        lazy[p]+=x;
        return;
    }
    pushdown(p,L,R);
    /*
    递归修改，递归方式和区间查询完全相同
    */
    val[p]=val[p<<1]+val[p<<1|1];
}

```

**需要注意的是，如果是带区间修改的线段树（有懒标记的线段树），在单点修改/查询，区间修改/查询 的递归访问子节点之前都一定要先pushdown**

因为，pushdown是我们保证当前访问到的节点维护的信息正确的手段，任何祖先链上有懒标记的节点，其信息都是过时的

而只要在向下递归前都通过pushdown下传懒标记，就可以保证祖先链上没有懒标记，也就保证了我们访问到的节点其信息是正确的

## 一些小习惯

我们注意到有几个操作重复出现在了不同的函数中，其中一个是

```cpp
val[p]=val[p<<1]+val[p<<1|1];
```

我们发现当修改递归更新了子节点，父节点会在回溯的时候做这样的 `pushup` 操作

这就是我们的pushup操作，或者你也可以叫它pull，我们通常将它封装为一个pushup函数

```cpp
void pushup(int p){
    val[p]=val[p<<1]+val[p<<1|1];
}

```

另外一个操作是

```cpp
val[p]+=(R-L+1)*x;
lazy[p]+=x;
```

这个操作在打懒标记和pushdown中都出现了（因为pushdown实际上就是给两个子节点打上懒标记）

我们通常来说将其封装为一个apply函数

```cpp
void apply(int p,int L,int R,int x){
    val[p]+=(R-L+1)*x;
    lazy[p]+=x;
}

```

这样，我们的线段树模板就大功告成了，完整模板如下：

<!-- 这里可以链接一个cpp文件 -->

[Segment Tree](Segment_Tree.cpp)

<!-- 这里可以让他们休息一会 -->

# 线段树能够存储的信息

线段树可以对非常多种类的信息实现高效的查询和修改，但是具体哪些信息才能使用线段树存储呢？

在正确性上，一种信息需要由线段树维护通常需要要求其有以下性质：

- 设信息集合为 $S$，而其左右子区间的合并运算为 $\oplus$ ，我们需要运算满足结合律，即

$$
(a\oplus b) \oplus c=a\oplus (b\oplus c)
$$

不需要满足：
- 交换律
- 可减性（逆元）

另外如果还需要支持区间修改，需要满足：
- 标记作用对信息合并满足分配律，即

$$
f(a\oplus b)=f(a)\oplus f(b)
$$

直观地说，即满足对于一个节点打标记修改相当于对它的两个子节点修改之后合并

也就是说，简单的线段树实现能够支持维护以下数据：
| 维护的区间值 | 支持的区间修改 | 懒标记更新方式与注意点 |
| :--- | :--- | :--- |
| 区间和 | 区间加、区间赋值、区间乘加（`ax + b`） | 区间加时 `sum += tag * len`；乘加需规定先乘后加的优先级，以及给懒标记也乘 |
| 区间最值 | 区间加、区间赋值、区间乘（正数） | 乘负数会导致最大、最小值互换，乘 $0$ 会导致全部归零，通常只会要求维护非负乘法 |
| 区间异或和 | 区间赋值、区间异或 | 区间异或 `v` 时，仅当区间长度为奇数才需更新节点值 `val ^= v` |
|区间 $\gcd , \operatorname{lcm}$|不是很好支持|无|
| 0/1 序列连续段 | 区间反转（`0/1` 互换）、区间赋值 | 反转需同时维护 `0` 和 `1` 两套连续段长度，标记下传时交换 |
| 最大子段和 | 区间赋值 | 赋值为正数时最大子段和为 `v * len`，为负数时为 `v` |

# 动态开点

在线段树的基础上，我们发现，如果 $n$ 非常大（比如 $10^9$ ）但是 $q$ 没有那么大（比如 $5 \cdot 10^5$ ），我们就没法开线段树了，因为线段树需要开 $O(n)$ 的空间

但是我们注意到，对于线段树的任意操作只会访问到 $O(\log n)$ 个节点，所以我们可以只把需要用的节点开出来，具体操作就是，如果我们进入到一个新的节点，但这个节点没有初始化，我们就初始化它，否则就正常访问即可

由于按照复杂度计算，我们访问的节点数量会到达 $O(q\log n)$ 数量级，乘上一个常数，我们一般开 $q*50$ 个点，具体题目具体分析，在使用动态开点线段树时，由于空间常数非常大，请注意空间限制

问题：实现一个数据结构，支持：

- ADD pos x  $(1\le pos , x \le 10^9)$ 给数组中 $pos$ 位置加上 $x$
- QUERY L R  $(1\le L \le R \le 10^9)$ 查询数组中 $[L,R]$ 的和

数组初值全为0

```cpp
const int M=5e5+5;
class{
    public:
    int root,tot;
    int v[M*50],ls[M*50],rs[M*50];
    void init(int n){
        root=tot=0;
        for(int i=0;i<=n*50;i++) v[i]=ls[i]=rs[i]=0;
    }
    void pushup(int p){
        v[p]=v[ls[p]]+v[rs[p]];
        //由于v[0]=0
        //所以访问到未访问过的点并不会导致问题
    }
    int query(int &p,int L,int R,int ql,int qr){//注意这里传的节点编号p是引用
        if(!p) p=++tot;//基本上只要加这一行就行了，非常简单
        if(L>=ql&&R<=qr){
            return v[p];
        }
        int mid=(L+R)>>1;
        if(mid<ql) return query(rs[p],mid+1,R,ql,qr);
        else if(mid>=qr) return query(ls[p],L,mid,ql,qr);
        else return query(ls[p],L,mid,ql,qr)+query(rs[p],mid+1,R,ql,qr);
    }
    void modify(int p,int L,int R,int pos,int x){
        //modify实现，类似query，记得pushup
    }
}T;

//调用
cout << T.query(T.root,1,1e9,ql,qr);
```

# 可持久化

我们使用动态开点线段树，实现了单点修改和区间查询，现在，如果我们的问题改为：

先进行 $n$ 次单点修改 $(1\le n \le 10^5)$ 
- ADD pos val $(1\le pos,val \le 10^9)$

然后有 $q$ 次查询 $(1\le q \le 10^5)$
- QUERY l r L R  $(1\le l \le r \le n , 1\le L \le R \le 10^9)$
- 查询只进行第 $l$ 到第 $r$ 次单点修改操作之后，数组中区间 $L$ 到 $R$ 的和

应该怎么写呢？

一个朴素的想法是，我们构建 $n+1$ 颗线段树，第 $0$ 颗是空线段树，对于第 $i$ 颗线段树 $T_i$，进行 $[1,i]$ 的所有插入操作，然后我们如果要查询 QUERY l r L R，我们只需要返回

$T_r.query(L,R)-T_{l-1}.query(L,R)$

其实也就是一个前缀和，就可以了

~~但是这样写会被队友打死~~

我们发现，在进行一次单点修改操作之后，线段树上只会更改 $\log V$ 个点（ $V$ 表示值域的最大值）  
那么我们能不能想一种办法，每一次修改只在原有线段树的基础上新建一条新链，旧的节点就复用原有的信息呢？

有的兄弟有的，这就是主席树的原理

我们给每一个单点修改操作一个独立的根节点 $rt_i$ ，再加上表示空树的 $rt_0$ ，就有了 $n+1$ 个根节点，在第 $i$ 次单点修改操作中，我们同时使用两个根节点 $rt_i$ 和 $rt_{i-1}$ 向下递归

在递归到叶子之前，我们每一次只需要走向左右儿子的其中一个，假设我们走向右儿子，那么我们直接**复用**之前的左儿子，将当前 $rt_i$ 的左儿子设置为 $rt_{i-1}$ 的左儿子，然后让 $rt_i$ 和 $rt_{i-1}$ 都向右儿子走，递归直到叶子即可

```cpp
//M=5e5+5;
int rt[M];
void modify(int rt1,int &rt2,int L,int R,int pos,int x){
    rt2=++tot;
    ls[rt2]=ls[rt1],rs[rt2]=rs[rt1];
    v[rt2]=v[rt1];
    if(L==R){
        v[rt2]+=x;
        return;
    }
    int mid=(L+R)>>1;
    if(pos<=mid) modify(ls[rt1],ls[rt2],L,mid,pos,x);
    else modify(rs[rt1],rs[rt2],mid+1,R,pos,x);
    pushup(rt2);
}

//调用类似这样
T.modify(T.rt[i-1],T.rt[i],1,1e9,pos,x);
```

<!-- 我一直认为可以将主席树的节点插入渲染出一个3d的图像（可以是将连边/加点分布展示，可以拿手玩一下的那种），使用对于节点使用不同的颜色以及不同层级高度来表示不同的根，待会让ai尝试做这件事-->

查询就类似之前前缀和的思想

```cpp
int query(int rt1,int rt2,int L,int R,int ql,int qr){
    if(L>=ql&&R<=qr){
        return v[rt2]-v[rt1];
    }
    int mid=(L+R)>>1;
    if(mid<ql) return query(rs[rt1],rs[rt2],mid+1,R,ql,qr);
    else if(mid>=qr) return query(ls[rt1],ls[rt2],L,mid,ql,qr);
    else return query(ls[rt1],ls[rt2],L,mid,ql,qr)+query(rs[rt1],rs[rt2],mid+1,R,ql,qr);
}

T.query(T.rt[l-1],T.rt[r],1,1e9,L,R);
```

[Persistent Segment Tree](Persistent_Segment_Tree.cpp)  
这就是可持久化线段树，我们通常叫它主席树，我们也可以认为它是一个可持久化数组  
可持久化线段树的一个经典模板题是可以用于解决数组区间第 $k$ 小的查询，更具体地说是：

- query(L,R,k) $1\le L\le R\le n \le 10^5,1\le k \le len=(R-L+1)$

留给大家课后思考

另外，主席树的适用范围只有可以做前缀和/差分的数据

同时，可持久化家族还有很多别的数据结构

![alt text](image-1.png)

但是我们注意到一件事，普通的主席树只能支持单点修改和区间查询，因为不能在主席树上 pushdown ，会打乱其他的版本上的信息

如果我们想要让它支持区间修改，我们就需要用到标记永久化

# 标记永久化

标记永久化，顾名思义就是，我们的懒标记永远不会pushdown，一旦打上就永远留在这个节点上面，同时我们也不需要pushup

## 使用标记永久化支持对主席树的区间修改和单点查询

使用标记永久化支持区间修改和单点查询非常简单，递归部分和普通动态开点线段树几乎完全一样

但是当前区间被完全包含的时候，我们直接把这个懒标记永久留在当前节点上，然后单点查询的时候，我们依次加上整个路径上节点上的标记值就可以了

<!-- 这里最好也放一个演示图 -->

```cpp
void modify(int rt1,int &rt2,int L,int R,int ql,int qr,int x){
    if(!rt2) rt2=++tot;
    v[rt2]=v[rt1];
    if(L>=ql&&R<=qr){
        v[rt2]+=x;
        return;
    }
    //和之前一样，不赘述
}

int query(int rt1,int rt2,int L,int R,int pos){
    if(L==R){
        return v[rt2]-v[rt1];
    }
    int mid=(L+R)>>1;
    if(pos<=mid) return v[rt2]-v[rt1]+query(ls[rt1],ls[rt2],L,mid,pos);
    else return v[rt2]-v[rt1]+query(rs[rt1],rs[rt2],mid+1,R,pos);
}
```

## 可以做的更好吗？

注意到，使用标记永久化我们可以做的更好，可以让主席树支持~~满血版~~区间修改和区间查询

我们现在需要一个`val`数组和一个`tag`数组，`val`表示这个节点子树内 `tag` 对其贡献的总和，`tag`表示的是这个节点被打上的标记的总和

### 修改

在我们向下递归的时候，如果当前节点不被 $[ql,qr]$ 包含，则必定是相交，交集长度为 $len=\min(R,qr)-\max(L,ql)+1$ ，我们给当前节点的 $val$ 加上 $len*x$

如果当前节点已经被 $[ql,qr]$ 包含，我们就给 $tag$ 加上 $x$

```cpp
void modify(int rt1,int &rt2,int L,int R,int ql,int qr,int x){
    rt2=++tot;
    v[rt2]=v[rt1],ls[rt2]=ls[rt1],rs[rt2]=rs[rt1],tag[rt2]=tag[rt1];
    int len=min(R,qr)-max(L,ql)+1;
    v[rt2]+=len*x;
    if(L>=ql&&R<=qr){
        tag[rt2]+=x;
        return;
    }
    int mid=(L+R)>>1;
    if(mid<ql) modify(rs[rt1],rs[rt2],mid+1,R,ql,qr,x);
    else if(mid>=qr) modify(ls[rt1],ls[rt2],L,mid,ql,qr,x);
    else modify(ls[rt1],ls[rt2],L,mid,ql,qr,x),modify(rs[rt1],rs[rt2],mid+1,R,ql,qr,x);
}
```

### 查询

查询类似，我们在递归的时候，沿路加上所有 $tag*len$ ，如果当前节点完全被包含则返回 $val$

```cpp
int query(int rt1,int rt2,int L,int R,int ql,int qr){
    if(L>=ql&&R<=qr){
        return v[rt2]-v[rt1];
    }
    int len=min(R,qr)-max(L,ql)+1;
    int res=len*(tag[rt2]-tag[rt1]);
    int mid=(L+R)>>1;
    if(mid<ql) return res+query(rs[rt1],rs[rt2],mid+1,R,ql,qr);
    else if(mid>=qr) return res+query(ls[rt1],ls[rt2],L,mid,ql,qr);
    else return res+query(ls[rt1],ls[rt2],L,mid,ql,qr)+query(rs[rt1],rs[rt2],mid+1,R,ql,qr);
}
```

这样我们就实现了完美的主席树，支持区间修改与区间查询

# 树套树

有时候我们需要维护二维信息，具体来说，是这样的查询：

- QUERY x1 x2 y1 y2 ：查询 $x1\le x\le x2\le n,y1\le y\le y2\le m$ 这个范围内所有点的权值和

我们可以使用树套树在 $O(\log n\log m)$ 时间内解决这样的查询

树套树其实很简单，就是建立一颗普通线段树，它的每一个节点都是一颗动态开点线段树，所有节点共享一个公共的节点池

如果我们使用标记永久化，同样可以让树套树也支持区间修改和区间查询，区别于对于主席树我们开的两个数组 `val` 和 `tag` ，这里我们对于每一个节点开两颗动态开点线段树，分别是 `val` 树和 `tag` 树，内层树每个节点也各自有一个 `val` 和 `tag` 值，这样相当于对内外层分别做了一个标记永久化

## 修改

树套树的结构其实相当简单，就是外层线段树的区间表示第一维的区间，而内层线段树的区间表示第二维区间

那么如何修改？我们先在外层树上递归，和之前的操作类似，如果当前区间和 $[ql,qr]$ 相交，相交长度为 $len$ ，那么我们就对于当前节点的内层 $val$ 树进行修改，将区间，如果被包含则对于内层 $tag$ 树进行修改并且返回

```cpp
const int M=1e5+5;
int v_rt[M<<2],tag_rt[M<<2];
int v[M*150],tag[M*150],ls[M*150],rs[M*150];//空间开销非常巨大
void modify_in(int &p,int L,int R,int ql2,int qr2,int x){
    if(!p) p=++tot;
    int len=min(R,qr2)-max(L,ql2)+1;
    v[p]+=x*len;
    if(L>=ql2&&R<=qr2){
        tag[p]+=x;
        return;
    }
    int mid=(L+R)>>1;
    if(mid<ql2) modify_in(rs[p],mid+1,R,ql2,qr2,x);
    else if(mid>=qr2) modify_in(ls[p],L,mid,ql2,qr2,x);
    else modify_in(ls[p],L,mid,ql2,qr2,x),modify_in(rs[p],mid+1,R,ql2,qr2,x);
}
void modify(int p,int L,int R,int ql1,int qr1,int ql2,int qr2,int x){
    int len=min(R,qr1)-max(L,ql1)+1;
    modify_in(v_rt[p],1,m,ql2,qr2,x*len);
    if(L>=ql1&&R<=qr1){
        modify_in(tag_rt[p],1,m,ql2,qr2,x);
        return;
    }
    int mid=(L+R)>>1;
    if(mid<ql1) modify(p<<1|1,mid+1,R,ql1,qr1,ql2,qr2,x);
    else if(mid>=qr1) modify(p<<1,L,mid,ql1,qr1,ql2,qr2,x);
    else modify(p<<1,L,mid,ql1,qr1,ql2,qr2,x),modify(p<<1|1,mid+1,R,ql1,qr1,ql2,qr2,x);
}

```

## 查询

查询完全类似，不多赘述

```cpp
int query_in(int p,int L,int R,int ql2,int qr2){
    if(L>=ql2&&R<=qr2){
        return v[p];
    }
    int len=min(R,qr2)-max(L,ql2)+1;
    int res=len*tag[p];
    int mid=(L+R)>>1;
    if(mid<ql2) return res+query_in(rs[p],mid+1,R,ql2,qr2);
    else if(mid>=qr2) return res+query_in(ls[p],L,mid,ql2,qr2);
    else return res+query_in(ls[p],L,mid,ql2,qr2)+query_in(rs[p],mid+1,R,ql2,qr2);
}
int query(int p,int L,int R,int ql1,int qr1,int ql2,int qr2){
    if(L>=ql1&&R<=qr1){
        return query_in(v_rt[p],1,m,ql2,qr2);
    }
    int len=min(R,qr1)-max(L,ql1)+1;
    int res=len*query_in(tag_rt[p],1,m,ql2,qr2);
    int mid=(L+R)>>1;
    if(mid<ql1) return res+query(p<<1|1,mid+1,R,ql1,qr1,ql2,qr2);
    else if(mid>=qr1) return res+query(p<<1,L,mid,ql1,qr1,ql2,qr2);
    else return res+query(p<<1,L,mid,ql1,qr1,ql2,qr2)+query(p<<1|1,mid+1,R,ql1,qr1,ql2,qr2);
}
```

# 李超线段树

虽然前面的每一个知识点都衔接非常流畅，但是现在我们要讲的李超线段是是一类处理的问题完全不同的线段树

形式化地说，李超树可以处理如下操作：

- 加入一个一次函数，定义域为 $[L,R]$ 
- 查询插入的所有一次函数在单点 $k$ 处取值最大的那个，如果有多个函数取值相同，取编号最小的

插入操作时间复杂度为 $O(\log^2 V)$ , $V$ 为定义域大小  
查询操作时间复杂度为 $O(\log V)$

李超线段树不需要动态开点，同时也不需要pushup/pushdown ，当然，也可以为了加大定义域将其改为动态开点版本，不过做法非常朴素，是所有高级线段树中最适合改动态开点的一种，因此我们这里只讨论普通的李超线段树

## 插入

插入的本质，是给 $[l_i,r_i]$ 区间插入一根线段，既然是区间修改，我们很容易想到我们可以给每一个节点打一个懒标记，每一个点的懒标记是一个线段，表示要用这根线段修改整个区间

现在我们要插入一根线段 $f_i$ ，考虑一个被这条线段完整覆盖的区间 $[l,r]$：
- 如果这个区间当前没有懒标记，我们就直接将这条线段设置为懒标记并且返回
- 如果当前这个区间有懒标记，由于这个懒标记难以合并，我们需要尝试下传懒标记，但是由于子节点也会有自己的标记，可能还会产生冲突，我们需要递归下传

![alt text](image-2.png)

我们按照函数值的大小将区间分为两个子区间，我们发现，这两个子区间中**至少有一个被左半区间或者右半区间完全包含**，也就是说，较不优的那一根线段只有可能在较小的一半区间才能成为答案，我们用另一条线段作为这个区间的懒标记，将这条线段递归下传，可以发现这样只会向左右区间中的一个区间下传，这样就保证了下传懒标记的复杂度

具体的做法是：设当前区间的中点为 $mid$ ，我们拿新线段 $f$ 在中点处的值与原线段 $g$ 在中点处的值作比较

如果新线段 $f$ 在中点处更优，则做一个 `swap` ，然后我们现在讨论 $f$ 在中点处不优的情况

- 如果在左端点处 $f$ 更优，则 $f$ 与 $g$ 一定在左区间产生了交点，$f$ 只有在左区间才有可能成为最优线段，我们将 $f$ 向左区间递归下传
- 如果在右端点处 $f$ 更优，相似地，我们将其向右区间递归下传
- 如果左右端点处 $f$ 都不优，那么 $f$ 无论如何都不可能成为答案，那么无需下传

除了这种情况以外，还有可能是 $f$ 与 $g$ 在中点处相等，那么实现的时候我们可以按照 $f$ 在中点处不优的情况实现

最后我们将 $g$ 作为当前区间的懒标记

区间修改一共会递归到 $\log V$ 个节点，每一个节点递归下传懒标记又是类似单点修改的 $\log V$ 复杂度，所以插入复杂度为 $\log^2 V$

代码是查询最大值的版本，而非最大值的线段编号

```cpp
struct func{
    int a,b;
    int val(int x){
        return x*a+b;
    }
};
int vis[M<<2];
func lazy[M<<2];
void update(int p,int L,int R,func f){
    if(!vis[p]){
        vis[p]=1;
        lazy[p]=f;
        return;
    }
    int mid=(L+R)>>1;
    func g=lazy[p];
    if(f.val(mid)>g.val(mid)) swap(f,g);
    lazy[p]=g;
    if(L==R) return;
    if(f.val(L)>g.val(L)) update(p<<1,L,mid,f);
    if(f.val(R)>g.val(R)) update(p<<1|1,mid+1,R,f);
}
void modify(int p,int L,int R,int ql,int qr,func x){
    if(L>=ql&&R<=qr){
        if(vis[p]){
            update(p,L,R,x);
        }else{
            vis[p]=1;
            lazy[p]=x;
        }
        return;
    }
    int mid=(L+R)>>1;
    if(mid<ql) modify(p<<1|1,mid+1,R,ql,qr,x);
    else if(mid>=qr) modify(p<<1,L,mid,ql,qr,x);
    else modify(p<<1,L,mid,ql,qr,x),modify(p<<1|1,mid+1,R,ql,qr,x);
}
```

## 查询

我们按照线段树的单点查询方式递归查询，对于访问到的每一个点，都查询其懒标记记录的线段在查询的点 $k$ 处的值，将这些值取最大值即可，复杂度 $O(\log V)$

## 代码

代码是查询最大值的版本

```cpp
int query(int p,int L,int R,int pos){
    int res=vis[p]?lazy[p].val(pos):-inf;
    if(L==R){
        return res;
    }
    int mid=(L+R)>>1;
    if(pos<=mid) return max(res,query(p<<1,L,mid,pos));
    else return max(res,query(p<<1|1,mid+1,R,pos));
}
```
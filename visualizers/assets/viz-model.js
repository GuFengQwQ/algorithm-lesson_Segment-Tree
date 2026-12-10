/* Deterministic algorithm traces shared by both Canvas editions. */
(() => {
  'use strict';

  const modules = {};
  function lesson(id, title, summary, inputLabel, format, presets) {
    modules[id] = { title, summary, inputLabel, format, presets: presets.map(([name, input, ops = '']) => ({name, input, ops})) };
  }
  const array = '初始数组';
  const domain = '值域上限 V';
  lesson('00-intro', '引入 · 前缀和与线段树', '同一次修改，为什么两种结构的代价不同？', array, 'ADD pos x / Q L R / RANGE L R x', [
    ['从首位更新', '1 2 3 4 5 6 7 8', 'ADD 1 3\nQ 2 6\nRANGE 3 5 2'], ['末位更新', '3 1 4 1 5 9', 'ADD 6 -4\nQ 1 6\nADD 1 2'], ['比较多次更新', '2 4 6 8', 'ADD 2 5\nADD 1 -1\nQ 1 4'],
  ]);
  lesson('01-build', '线段树的建立', '沿 DFS 下潜分割区间，回溯时由 pushup 合并区间和。', array, '', [
    ['五个叶子', '1 2 3 4 5'], ['两个元素', '7 -3'], ['八叶满树', '2 7 1 8 2 8 1 8'],
  ]);
  lesson('02-point-ops', '单点查询与修改', '沿唯一分支抵达叶子，修改后逐层重算祖先。', array, 'Q pos / ADD pos x', [
    ['查询再更新', '1 2 3 4 5', 'Q 3\nADD 2 4\nQ 2'], ['最右叶与负增量', '4 0 -3 8', 'ADD 4 -10\nQ 4'], ['反复修改同一点', '6 5 4 3 2 1', 'ADD 1 3\nADD 1 -9\nQ 1'],
  ]);
  lesson('03-range-query', '区间查询与访问界', '追踪完全覆盖、部分相交与剪枝，数一数每层访问了几个节点。', array, 'Q L R', [
    ['跨过分界线', '1 2 3 4 5 6 7 8', 'Q 2 7'], ['根节点直接命中', '2 7 1 8 2', 'Q 1 5\nQ 3 3'], ['两侧继续分解', '1 1 2 3 5 8 13 21 34 55', 'Q 2 9\nQ 4 8'],
  ]);
  lesson('04-lazy-range', '区间修改与懒标记', '完整区间先记账，需要读写子区间时再 pushdown。', array, 'RANGE L R x / Q L R / ADD pos x', [
    ['先挂起再下传', '1 2 3 4 5 6 7 8', 'RANGE 1 8 3\nQ 2 5'], ['抵消两次增量', '4 1 7 2', 'RANGE 1 4 5\nRANGE 1 4 -5\nQ 2 3'], ['单点触发下传', '0 0 0 0 0 0', 'RANGE 1 3 4\nADD 2 -2\nQ 1 3'],
  ]);
  lesson('05-dynamic-sparse', '动态开点线段树', '只在修改路径上分配节点，查询空指针直接返回 0。', domain, 'ADD pos x / Q L R', [
    ['两条分支与空指针', '16', 'ADD 3 5\nADD 13 7\nQ 5 15'], ['只查询空树', '64', 'Q 11 20\nADD 64 2\nQ 63 63'], ['十亿值域', '1000000000', 'ADD 999999999 6\nADD 1000000000 -2\nQ 999999999 1000000000'],
  ]);
  lesson('06-persistent-3d', '可持久化线段树', '每个版本复制一条新链，跨层虚线指向复用的旧节点。', domain, 'ADD pos x / Q l r L R', [
    ['四次插入', '4', 'ADD 2 3\nADD 4 5\nADD 1 2\nADD 2 4\nQ 2 4 1 2'], ['八点与左右复用', '8', 'ADD 7 3\nADD 2 5\nADD 8 2\nQ 1 3 5 8'], ['同一叶的历史', '4', 'ADD 2 7\nADD 2 -3\nADD 2 2\nQ 2 3 2 2'],
  ]);
  lesson('07-permanent-tag', '标记永久化', '标记保留在原节点，用查询路径或交集长度计算贡献。', '模式与长度', 'RANGE L R x / QPOS pos / Q L R', [
    ['基础 · 路径累加', 'basic 4', 'RANGE 1 4 3\nRANGE 1 2 2\nQPOS 2'], ['满血 · 区间交集', 'full 8', 'RANGE 2 7 4\nRANGE 1 8 3\nQ 3 6'], ['满血 · 单点退化', 'full 4', 'RANGE 2 4 5\nRANGE 3 3 -2\nQPOS 3\nQ 2 4'],
  ]);
  lesson('08-tree-of-trees', '树套树 · 二维矩形', '在外层分解行区间，用内层 val 树与 tag 树处理列区间。', '网格尺寸', 'RECT x1 x2 y1 y2 x / QRECT x1 x2 y1 y2', [
    ['两个矩形相交', '4x4', 'RECT 1 4 1 2 2\nRECT 2 3 2 4 3\nQRECT 2 4 2 3'], ['全图挂标记', '4x4', 'RECT 1 4 1 4 2\nQRECT 2 3 2 3'], ['相邻行与负增量', '4x4', 'RECT 1 2 1 3 5\nRECT 3 4 2 4 -3\nQRECT 1 4 1 4'],
  ]);
  lesson('09-lichao', '李超线段树', '中点胜者留在节点，另一条直线只到可能反超的半区间。', domain, 'INS L R k b / Q x', [
    ['交叉与交换', '8', 'INS 1 8 1 0\nINS 1 8 -1 10\nQ 7'], ['局部线段', '10', 'INS 1 10 0 2\nINS 3 8 2 -3\nQ 2\nQ 6'], ['平行线与空查询', '8', 'Q 3\nINS 1 8 2 1\nINS 1 8 2 3\nQ 8'],
  ]);

  const clone = value => JSON.parse(JSON.stringify(value));
  const split = text => text.trim().split(/[\s,，]+/).filter(Boolean);
  const midpoint = (l, r) => l + Math.floor((r - l) / 2);
  const overlap = (l, r, ql, qr) => Math.max(0, Math.min(r, qr) - Math.max(l, ql) + 1);
  const covered = (node, l, r) => l <= node.l && node.r <= r;
  const interval = ({l, r}) => `[${l}, ${r}]`;
  const sum = values => values.reduce((a, b) => a + b, 0);
  const lineValue = (line, x) => line.k * x + line.b;
  function wins(line, other, x) {
    const delta = lineValue(line,x)-lineValue(other,x);
    return delta > 0 || (delta === 0 && line.id < other.id);
  }
  const jump = { intro: '00-intro', build: '01-build', point: '02-point-ops', query: '03-range-query', lazy: '04-lazy-range', sparse: '05-dynamic-sparse', persistent: '06-persistent-3d', permanent: '07-permanent-tag', outer: '08-tree-of-trees', lichao: '09-lichao' };

  function checked(value, min, max, label) {
    if (!/^[+-]?\d+$/.test(value) || Number(value) < min || Number(value) > max)
      throw Error(`${label}请输入 ${min} 到 ${max} 之间的整数。`);
    return Number(value);
  }

  function parse(id, input, raw) {
    const config = modules[id];
    if (!config) throw Error('未知的可视化模块。');
    let values, mode, domain;
    if (config.inputLabel === array) {
      values = split(input).map(v => checked(v, -1000000, 1000000, '数组元素：'));
      const [min,max] = id === jump.intro ? [4,10] : [2,12];
      if (values.length < min || values.length > max) throw Error(`请输入 ${min} 到 ${max} 个数组元素，可用空格或逗号分隔。`);
      domain = values.length;
    } else if (id === jump.permanent) {
      const match = /^(basic|full)\s+([48])$/i.exec(input.trim());
      if (!match) throw Error('请输入 basic 4、basic 8、full 4 或 full 8。');
      mode = match[1].toLowerCase();
      domain = Number(match[2]);
    } else if (id === jump.outer) {
      if (!/^4\s*[x×]\s*4$/i.test(input.trim())) throw Error('网格尺寸请输入 4x4。');
      domain = 4;
    } else {
      domain = checked(input.trim(), id === jump.persistent ? 4 : 2, id === jump.sparse ? 1000000000 : id === jump.lichao ? 64 : 8, '值域：');
      if (id === jump.persistent && domain !== 4 && domain !== 8) throw Error('主席树值域上限请输入 4 或 8。');
    }
    const forms = Object.fromEntries(config.format.split(' / ').map(item => {
      const [name,...args] = item.split(' ');
      return [name,args];
    }));
    const rows = config.format ? raw.split(/\r?\n/).map((row,i) => [row.trim(), i+1]).filter(([row]) => row) : [];
    if (config.format && !rows.length) throw Error('请输入至少一条操作。');
    if (rows.length > 24) throw Error('一次最多演示 24 条操作。');
    let versions = 0;
    const ops = rows.map(([row, index]) => {
      const [word, ...fields] = split(row);
      const name = word.toUpperCase();
      const form = forms[name];
      const error = message => Error(`第 ${index} 行：${message}`);
      if (!form || fields.length !== form.length) throw error(`可用命令 ${config.format}。`);
      const args = fields.map((field, i) => {
        const arg = form[i];
        const isValue = ['x','k','b'].includes(arg) && !(name === 'Q' && id === jump.lichao);
        if (isValue) return checked(field, -1000000, 1000000, `第 ${index} 行 ${arg}：`);
        return checked(field, 1, ['l','r'].includes(arg) ? versions : domain, `第 ${index} 行 ${arg}：`);
      });
      if (name === 'ADD' && id === jump.persistent) versions++;
      if (name === 'Q' && id === jump.persistent && (args[0] > args[1] || args[2] > args[3])) throw error('需满足 l ≤ r 且 L ≤ R。');
      if (['RECT','QRECT'].includes(name) && (args[0] > args[1] || args[2] > args[3])) throw error('需满足 x1 ≤ x2 且 y1 ≤ y2。');
      if (form[0] === 'L' && args[0] > args[1]) throw error('区间左端点不能大于右端点。');
      if (name === 'Q' && mode === 'basic') throw error('基础模式的单点查询使用 QPOS pos。区间查询请选择 full 模式。');
      return {name, args, text: [name, ...args].join(' ')};
    });
    return { values, mode, domain, ops };
  }

  function tree(l, r, h = 1, depth = 0) {
    const node = {l, r, h, depth, sum: 0, tag: 0, val: 0};
    if (l < r) {
      const mid = midpoint(l,r);
      node.left = tree(l,mid,h*2,depth+1);
      node.right = tree(mid+1,r,h*2+1,depth+1);
    }
    return node;
  }
  function children(node) { return [node.left, node.right].filter(Boolean); }
  function flatten(root) { return root ? [root, ...children(root).flatMap(flatten)] : []; }
  function nodes(root) {
    return flatten(root).map(({left,right,...node}) => ({...node, leftId: left?.id, rightId: right?.id}));
  }
  function fill(node, values) {
    node.sum = node.l === node.r ? values[node.l-1] : sum(children(node).map(child => fill(child,values)));
    return node.sum;
  }
  function mark(marks, node, tone) { marks[node.h] = tone; }
  function recorder(domain, mode) {
    const steps = [];
    let op = '';
    return {
      steps,
      operation(value) { op = value.text; },
      add(title, detail, state = {}) { steps.push(clone({title,detail,domain,mode,op,...state})); },
      snapshot(state) { steps.push({domain,mode,op,...state}); },
    };
  }

  function build(config, out) {
    const {values,domain} = config;
    const root = {l:1,r:domain,h:1,depth:0,sum:null};
    function visit(node) {
      const {l,r,h,depth} = node;
      const emit = (title, detail, tone, extra) => out.add(title, detail, {nodes:nodes(root),values,marks:{[h]:tone},focus:h,...extra});
      if (l === r) {
        node.sum = values[l-1];
        emit('叶子赋值', `a[${l}] = ${node.sum}，写入节点 p = ${h}。`, 'green');
        return;
      }
      const mid = midpoint(l,r);
      node.left = {l,r:mid,h:h*2,depth:depth+1,sum:null};
      node.right = {l:mid+1,r,h:h*2+1,depth:depth+1,sum:null};
      emit('二分区间', `p = ${h}，mid = ${mid}。左儿子 p << 1 = ${h*2}，右儿子 p << 1 | 1 = ${h*2+1}。`, 'blue', {split:[h*2,h*2+1]});
      visit(node.left);
      visit(node.right);
      node.sum = node.left.sum + node.right.sum;
      emit('回溯 pushup', `v[${h}] = v[${h*2}] + v[${h*2+1}] = ${node.left.sum} + ${node.right.sum} = ${node.sum}。`, 'green', {split:[h*2,h*2+1], formula:`${node.left.sum} + ${node.right.sum} = ${node.sum}`, ...(h === 1 ? {result:node.sum} : {})});
    }
    visit(root);
  }

  function dense(id, config, out) {
    const {values,domain,ops} = config;
    const root = tree(1,domain);
    fill(root,values);
    const prefix = () => values.map((_, i) => sum(values.slice(0, i+1)));
    const totals = [0,0];
    const intro = id === jump.intro;
    const lazy = id === jump.lazy || intro;
    out.add('初始区间和', '每个节点存储自己的区间和。选择下一步执行第一条命令。', {nodes:nodes(root), values, prefix:prefix(), totals});
    for (const op of ops) {
      out.operation(op);
      const [a,b,c] = op.args;
      const isQuery = op.name === 'Q';
      const isPoint = op.name === 'ADD' || (isQuery && id === jump.point);
      const l = a, r = isPoint ? a : b;
      const delta = isQuery ? 0 : isPoint ? b : c;
      const marks = {}, visits = [], terms = [];
      const prefixWork = isQuery ? (l === 1 ? 1 : 2) : domain-l+1;
      let visitsNow = 0;
      const prefixBefore = prefix();
      const emit = (title,detail,node,extra = {}) => out.add(title,detail,{nodes:nodes(root),values, marks, visits, terms, prefix:prefix(), prefixBefore, prefixWork, treeWork:visitsNow, totals, range:[l,r], isQuery, focus:node?.h, ...extra});
      function increase(node, amount) {
        node.sum += amount * (node.r-node.l+1);
        if (lazy && node.l < node.r) node.tag += amount;
      }
      function visit(node) {
        const {l:lo,r:hi,depth} = node;
        visits[depth] = (visits[depth] || 0) + 1;
        visitsNow++;
        if (covered(node,l,r)) {
          mark(marks,node,'green');
          if (isQuery) {
            terms.push(node.sum);
            emit(isPoint ? '读取叶子' : '完全覆盖 · 直接返回', `${interval(node)} 的区间和为 ${node.sum}。`, node);
          } else {
            const old = node.sum;
            increase(node,delta);
            emit(node.l === node.r ? '更新叶子' : '完全覆盖 · 记下懒标记', `val = ${old} + ${delta} × ${hi-lo+1} = ${node.sum}${node.tag ? `，lazy = ${node.tag}` : ''}。`, node);
          }
          return node.sum;
        }
        mark(marks,node,'blue');
        const mid = midpoint(lo,hi);
        emit(isPoint ? '沿唯一分支下潜' : '部分相交 · 继续递归', `mid = ${mid}，${isPoint ? `位置 ${l} 位于${l <= mid ? '左' : '右'}子区间` : '只进入与查询或修改有交集的子区间'}。`, node);
        if (node.tag) {
          const tag = node.tag;
          children(node).forEach(child => { increase(child,tag); mark(marks,child,'amber'); });
          node.tag = 0;
          emit('pushdown · 父标记归零', `给两个儿子下传 ${tag}，分别按区间长度更新 val，随后令父节点 lazy = 0。`, node, {split:children(node).map(child => child.h)});
        }
        let subtotal = 0;
        for (const child of children(node)) {
          if (overlap(child.l,child.r,l,r)) subtotal += visit(child);
          else mark(marks,child,'muted');
        }
        if (!isQuery) {
          node.sum = node.left.sum + node.right.sum;
          mark(marks,node,'green');
          emit('回溯 pushup', `v[${node.h}] = ${node.left.sum} + ${node.right.sum} = ${node.sum}。`, node, {formula:`${node.left.sum} + ${node.right.sum} = ${node.sum}`});
        }
        return subtotal;
      }
      if (!isQuery) for (let i = l-1; i < r; i++) values[i] += delta;
      const result = visit(root);
      totals[0] += prefixWork;
      totals[1] += visitsNow;
      const formula = isQuery ? `${terms.join(' + ')} = ${result}` : `v[1] = ${root.sum}`;
      emit(isQuery ? '得到查询结果' : '修改完成', intro && isQuery ? `前缀和相减与线段树分块求和都得到 ${result}。` : formula, root, {formula, result:isQuery ? result : root.sum, complete:true});
    }
  }

  function sparse({domain,ops}, out) {
    let root;
    let allocated = 0;
    out.add('空树 · rt = 0', `值域 [1, ${domain}]。节点池尚未分配任何节点。`, {nodes:[]});
    for (const op of ops) {
      out.operation(op);
      const [a,b] = op.args;
      const query = op.name === 'Q';
      const marks = {};
      const emit = (title, detail, node, extra) => out.add(title,detail,{nodes:nodes(root),marks,focus:node?.h,allocated,range:[a,query ? b : a],...extra});
      function update(old,l,r,h,depth,attach) {
        const node = old || {l,r,h,depth,sum:0,id:++allocated};
        attach(node);
        mark(marks,node,'blue');
        emit(old ? '复用已分配节点' : '沿修改路径开点', `id = ${node.id}，区间 ${interval(node)}，tot = ${allocated}。`, node);
        if (l === r) node.sum += b;
        else {
          const mid = midpoint(l,r);
          if (a <= mid) update(node.left,l,mid,h*2,depth+1,child => { node.left = child; });
          else update(node.right,mid+1,r,h*2+1,depth+1,child => { node.right = child; });
          node.sum = (node.left?.sum || 0) + (node.right?.sum || 0);
        }
        mark(marks,node,'green');
        emit(l === r ? '写入叶子' : '回溯更新区间和', `节点 ${node.id} 的 v = ${node.sum}。`, node);
      }
      function read(node,l,r,parent) {
        if (!node) {
          emit('空节点直接返回 0，不开点', `指针为 0，区间 [${l}, ${r}]，tot 保持 ${allocated}。`, parent, {missing:[l,r]});
          return 0;
        }
        mark(marks,node,covered(node,a,b) ? 'green' : 'blue');
        emit(covered(node,a,b) ? '完全覆盖' : '继续查询子区间', `访问节点 ${node.id} 的区间 ${interval(node)}。`, node);
        if (covered(node,a,b)) return node.sum;
        const mid = midpoint(l,r);
        return (a <= mid ? read(node.left,l,mid,node) : 0) + (b > mid ? read(node.right,mid+1,r,node) : 0);
      }
      if (query) {
        const result = read(root,1,domain);
        emit('查询完成', `区间 [${a}, ${b}] 的和为 ${result}，节点池大小仍是 ${allocated}。`, root, {result});
      } else {
        update(root,1,domain,1,0,node => { root = node; });
        emit('修改完成', `根节点的区间和为 ${root.sum}，共分配 ${allocated} 个节点。`, root, {result:root.sum});
      }
    }
  }

  function difference(node, l, r) {
    if (!overlap(node.l,node.r,l,r)) return 0;
    if (covered(node,l,r)) return node.sum;
    return children(node).reduce((total,child) => total + difference(child,l,r),0);
  }

  function persistent({domain,ops}, out) {
    const base = tree(1,domain);
    flatten(base).forEach(node => { node.version = 0; });
    const roots = [base];
    let allocated = 0;
    const size = flatten(base).length;
    const ref = node => ({v:node.version,h:node.h});
    const cover = (node,l,r) => {
      if (!overlap(node.l,node.r,l,r)) return [];
      if (covered(node,l,r)) return [ref(node)];
      return children(node).flatMap(child => cover(child,l,r));
    };
    const emit = (event,pair,formula,extra) => out.snapshot({
      event,pair,formula,roots:[...roots],allocated,fullCopy:(roots.length-1)*size,...extra,
    });
    emit('base',[0,0],'rt[0] = 0');
    for (const op of ops) {
      out.operation(op);
      if (op.name === 'ADD') {
        const [pos,delta] = op.args;
        const version = roots.length;
        const pair = [version-1,version];
        const previous = roots.at(-1);
        function copyNode(old) {
          allocated++;
          const {left,right,...node} = old;
          return {...node,version};
        }
        // Every edit replaces the active path, so earlier frames retain their exact graph.
        function descend(old,path,read,write) {
          let current = read();
          if (!old.left) {
            const value = current.sum + delta;
            write({...current,sum:value});
            emit('leaf',pair,`a[${pos}] = ${current.sum} + (${delta}) = ${value}`,{pulseNode:ref(current)});
            return;
          }
          const side = pos <= old.left.r ? 'left' : 'right';
          const other = side === 'left' ? 'right' : 'left';
          const shared = old[other];
          const from = ref(current);
          current = {...current,[other]:shared};
          write(current);
          emit('reuse',pair,`${other === 'left' ? 'ls' : 'rs'}[${path}] → rt[${shared.version}]${interval(shared)}`,{
            newEdge:{from,to:ref(shared),shared:true},
          });
          const child = copyNode(old[side]);
          write({...current,[side]:child});
          emit('link',pair,`rt[${version}]${interval(current)} → ${interval(child)}`,{
            newNode:ref(child),newEdge:{from,to:ref(child),shared:false},
          });
          descend(old[side],child.h,() => read()[side],node => write({...read(),[side]:node}));
          current = read();
          const {left,right} = current;
          const value = left.sum + right.sum;
          write({...current,sum:value});
          emit('pushup',pair,`v${interval(current)} = ${left.sum} + ${right.sum} = ${value}`,{
            pulseNode:from,pushup:[ref(left),ref(right)],result:path === 1 ? value : undefined,
          });
        }
        const root = copyNode(previous);
        roots.push(root);
        emit('root',pair,`rt[${version}] ← rt[${version-1}]`,{newNode:ref(root)});
        descend(previous,1,() => roots[version],node => { roots[version] = node; });
      } else {
        const [l,r,L,R] = op.args;
        const pair = [l-1,r];
        const newer = difference(roots[r],L,R);
        const older = difference(roots[l-1],L,R);
        emit('query',pair,`rt[${r}] − rt[${l-1}] = ${newer} − ${older} = ${newer-older}`,{
          range:[L,R],hits:[...cover(roots[r],L,R),...cover(roots[l-1],L,R)],result:newer-older,
        });
      }
    }
  }

  function tagAdd(node,l,r,delta,watch) {
    const len = overlap(node.l,node.r,l,r);
    if (!len) return;
    node.val += len*delta;
    if (covered(node,l,r)) node.tag += delta;
    if (watch) watch(node,len,covered(node,l,r));
    if (!covered(node,l,r)) children(node).forEach(child => tagAdd(child,l,r,delta,watch));
  }

  function tagRead(node,l,r,watch,basic = false) {
    const len = overlap(node.l,node.r,l,r);
    if (!len) return 0;
    const full = covered(node,l,r);
    if (watch) watch(node,len,full);
    if (full) return basic ? node.tag : node.val;
    return len*node.tag + children(node).reduce((total,child) => total+tagRead(child,l,r,watch,basic),0);
  }

  function permanent({domain,mode,ops},out) {
    const root = tree(1,domain);
    const basic = mode === 'basic';
    out.add(basic ? '基础版 · 永久标记' : '满血版 · val 与 tag', basic ? '完整覆盖时保存增量，单点查询沿根到叶累加。' : 'val 记录节点总和，tag 记录完整覆盖的增量。', {nodes:nodes(root)});
    for (const op of ops) {
      out.operation(op);
      const [l,b,delta] = op.args;
      const r = op.name === 'QPOS' ? l : b;
      const marks = {};
      let total = 0;
      const emit = (title,detail,node,len,extra) => out.add(title,detail,{nodes:nodes(root),marks,focus:node?.h,range:[l,r],overlap:node ? [Math.max(node.l,l),Math.min(node.r,r)] : null,len,...extra});
      const update = (node,len,full) => {
        mark(marks,node,full ? 'amber' : 'blue');
        emit(full ? '永久保存 tag' : '继续分解局部覆盖', full ? `${basic ? '' : `val[${node.h}] 加 ${len} × ${delta}，`}tag[${node.h}] 加 ${delta}，标记停留在 ${interval(node)}。` : basic ? `将 ${interval(node)} 分给有交集的孩子。` : `val[${node.h}] 加 ${len} × ${delta}，局部更新继续分解。`,node,len,{formula:basic ? undefined : `len = min(${node.r}, ${r}) − max(${node.l}, ${l}) + 1 = ${len}`});
      };
      function basicAdd(node) {
        const len = overlap(node.l,node.r,l,r);
        if (!len) return;
        const full = covered(node,l,r);
        if (full) node.tag += delta;
        update(node,len,full);
        if (!full) children(node).forEach(basicAdd);
      }
      if (op.name === 'RANGE') {
        if (basic) basicAdd(root);
        else tagAdd(root,l,r,delta,update);
        emit('修改完成', '标记保留在当时完整覆盖的节点。',null,null);
      } else {
        const terms = [];
        const result = tagRead(root,l,r,(node,len,full) => {
          const term = full && !basic ? node.val : node.tag*len;
          total += term;
          terms.push(term);
          mark(marks,node,full ? 'green' : 'blue');
          emit(basic ? '沿路径累加 tag' : '计算交集长度与贡献', basic ? `经过 ${interval(node)}，累加 tag = ${node.tag}，当前和为 ${total}。` : `${full ? '完整覆盖，返回 val' : 'len × tag'} = ${term}，累计 ${total}。`,node,len,{terms,formula:basic ? `${terms.join(' + ')} = ${total}` : `len = min(${node.r}, ${r}) − max(${node.l}, ${l}) + 1 = ${len}`});
        },basic);
        emit('查询完成', `区间 [${l}, ${r}] 的和为 ${result}。`,null,null,{result,formula:`${terms.join(' + ')} = ${result}`});
      }
    }
  }

  function treeOfTrees({domain,ops},out) {
    const outer = tree(1,domain);
    const internal = Object.fromEntries(flatten(outer).map(node => [node.h,{val:tree(1,domain),tag:tree(1,domain)}]));
    let grid = Array.from({length:domain},() => Array(domain).fill(0));
    let inner = Object.fromEntries(Object.entries(internal).map(([h,trees]) => [h,{val:nodes(trees.val),tag:nodes(trees.tag)}]));
    const outerNodes = nodes(outer);
    const snapshot = () => ({nodes:outerNodes,inner,grid});
    out.snapshot({title:'二维零矩阵',detail:'点选任一个 X 节点，查看它的两棵 Y 树。',...snapshot(),focus:1});
    for (const op of ops) {
      out.operation(op);
      const [x1,x2,y1,y2,delta] = op.args;
      const update = op.name === 'RECT';
      const marks = {};
      const selection = [x1,x2,y1,y2];
      const emit = (title,detail,node,extra) => out.snapshot({title,detail,...snapshot(),marks:{...marks},selection,focus:node?.h ?? 1,...extra});
      if (update) grid = grid.map((row,x) => x+1 < x1 || x+1 > x2 ? row :
        row.map((value,y) => y+1 >= y1 && y+1 <= y2 ? value+delta : value));
      function visit(node) {
        const count = overlap(node.l,node.r,x1,x2);
        if (!count) return 0;
        const full = covered(node,x1,x2);
        const trees = internal[node.h];
        mark(marks,node,full ? 'green' : 'blue');
        if (update) {
          function updateInner(field,amount) {
            const innerMarks = {};
            tagAdd(trees[field],y1,y2,amount,(yn,len,last) => {
              innerMarks[yn.h] = last ? 'amber' : 'blue';
              inner = {...inner,[node.h]:{...inner[node.h],[field]:nodes(trees[field])}};
              emit(`更新内层 ${field} 树`, `X ${interval(node)} 覆盖 ${count} 行，Y ${interval(yn)} 累计区间和${last ? '并保留 tag' : ''}，每列增量 ${amount}。`,node,{field,innerMarks:{...innerMarks},formula:`val += ${len} × ${amount}${last ? `     tag += ${amount}` : ''}`});
            });
          }
          updateInner('val',count*delta);
          if (full) updateInner('tag',delta);
          else children(node).forEach(visit);
          return 0;
        }
        const innerMarks = {};
        if (full) return tagRead(trees.val,y1,y2,(yn,len,last) => {
          innerMarks[yn.h] = last ? 'green' : 'blue';
          emit('查询内层 val 树', `X ${interval(node)} 完全覆盖，读取 Y ${interval(yn)} 在 ${len} 列上的更新和。`,node,{field:'val',innerMarks:{...innerMarks}});
        });
        const perRow = tagRead(trees.tag,y1,y2,(yn,len,last) => {
          innerMarks[yn.h] = last ? 'green' : 'blue';
          emit('查询内层 tag 树', `X ${interval(node)} 覆盖 ${count} 行，读取 Y ${interval(yn)} 在 ${len} 列上的每行增量。`,node,{field:'tag',innerMarks:{...innerMarks}});
        });
        const local = children(node).reduce((total,child) => total+visit(child),0);
        return perRow*count+local;
      }
      const result = visit(outer);
      emit(update ? '矩形修改完成' : '矩形查询完成',update ? `矩阵更新完成，每格增加 ${delta}。` : `矩形 [${x1}, ${x2}] × [${y1}, ${y2}] 的和为 ${result}。`,outer,update ? {} : {result});
    }
  }

  function lichao({domain,ops},out) {
    const root = tree(1,domain);
    const lines = [];
    out.add('没有候选线段', '插入任意线段后，可以查询该点所有覆盖线段中的最大值。',{nodes:nodes(root),lines});
    for (const op of ops) {
      out.operation(op);
      const [a,b,k,intercept] = op.args;
      const marks = {};
      const emit = (title,detail,node,extra) => out.add(title,detail,{nodes:nodes(root),lines,marks,focus:node?.h,segment:node ? [node.l,node.r] : null,...extra});
      if (op.name === 'Q') {
        let best = null;
        let winner = null;
        let node = root;
        while (node) {
          const evaluated = node.line ? lineValue(node.line,a) : null;
          if (evaluated !== null && (winner === null || wins(node.line,winner,a))) {
            best = evaluated;
            winner = node.line;
          }
          mark(marks,node,'blue');
          emit('沿查询路径取 max', `${interval(node)} ${evaluated === null ? '尚无候选' : `候选值为 ${evaluated}`}，路径最大值 ${best ?? '−∞'}。`,node,{x:a,best,f:node.line,winner});
          node = a <= midpoint(node.l,node.r) ? node.left : node.right;
        }
        emit('查询完成', best === null ? `没有线段覆盖 x = ${a}。` : `x = ${a} 时，最大值为 ${best}。`,null,{x:a,best,winner,result:best});
        continue;
      }
      const newLine = {l:a,r:b,k,b:intercept,id:lines.length + 1};
      lines.push(newLine);
      function update(node, next) {
        const {l,r} = node;
        const mid = midpoint(l,r);
        let f = next, g = node.line;
        mark(marks,node,'blue');
        if (!g) {
          node.line = f;
          mark(marks,node,'green');
          emit('放入空节点', `线段 f 留在 ${interval(node)} 作为该区间候选。`,node,{f,mid,hold:[l,r]});
          return;
        }
        const fm = lineValue(f,mid), gm = lineValue(g,mid);
        emit('比较中点', `m = ${mid}，f(m) = ${fm}，g(m) = ${gm}。`,node,{f,g,mid,formula:`f(${mid}) = ${fm}   g(${mid}) = ${gm}`});
        if (wins(f,g,mid)) {
          [f,g] = [g,f];
          node.line = g;
          emit('swap · 写回中点胜者', `将中点${fm === gm ? '同值时较早插入的' : '更高的'}候选线段写入 ${interval(node)}。`,node,{f,g,mid});
        }
        const leftWins = l < r && wins(f,g,l);
        const rightWins = l < r && wins(f,g,r);
        const pass = leftWins ? [l,mid] : rightWins ? [mid+1,r] : null;
        const hold = leftWins ? [mid,r] : rightWins ? [l,mid] : [l,r];
        mark(marks,node,'green');
        emit(pass ? '胜者留下 · 递归可能反超的一侧' : '胜者覆盖当前区间', pass ? `另一条线仅可能在 [${pass.join(', ')}] 反超。` : '另一条线在本区间没有反超位置。',node,{f,g,mid,hold,pass});
        if (leftWins) update(node.left,f);
        else if (rightWins) update(node.right,f);
      }
      function distribute(node) {
        if (!overlap(node.l,node.r,a,b)) return;
        if (covered(node,a,b)) { update(node,newLine); return; }
        mark(marks,node,'blue');
        emit('分解线段的有效区间', `${interval(node)} 与 [${a}, ${b}] 部分相交，继续下潜。`,node,{f:newLine,mid:midpoint(node.l,node.r)});
        children(node).forEach(distribute);
      }
      distribute(root);
    }
  }

  function trace(id,input,ops = '') {
    const config = parse(id,String(input),String(ops));
    const out = recorder(config.domain,config.mode);
    switch (id) {
      case jump.build: build(config,out); break;
      case jump.sparse: sparse(config,out); break;
      case jump.persistent: persistent(config,out); break;
      case jump.permanent: permanent(config,out); break;
      case jump.outer: treeOfTrees(config,out); break;
      case jump.lichao: lichao(config,out); break;
      default: dense(id,config,out);
    }
    return out.steps;
  }

  globalThis.VizModel = {modules,trace,difference};
})();

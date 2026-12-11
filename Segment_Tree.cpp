#include<bits/stdc++.h>
using namespace std;

const int M=5e5+5;

vector<int> a(M);

class{
    public:
    int v[M<<2],lazy[M<<2];
    void pushup(int p){
        v[p]=v[p<<1]+v[p<<1|1];
    }
    void apply(int p,int L,int R,int x){
        v[p]+=(R-L+1)*x;
        lazy[p]+=x;
    }
    void pushdown(int p,int L,int R){
        if(lazy[p]){
            int mid=(L+R)>>1;
            apply(p<<1,L,mid,lazy[p]);
            apply(p<<1|1,mid+1,R,lazy[p]);
            lazy[p]=0;
        }
    }
    void build(int p,int L,int R){
        lazy[p]=v[p]=0;
        if(L==R){
            v[p]=a[L];
            return;
        }
        int mid=(L+R)>>1;
        build(p<<1,L,mid),build(p<<1|1,mid+1,R);
        pushup(p);
    }
    int query(int p,int L,int R,int pos){
        if(L==R){
            return v[p];
        }
        pushdown(p,L,R);
        int mid=(L+R)>>1;
        if(pos<=mid) return query(p<<1,L,mid,pos);
        else return query(p<<1|1,mid+1,R,pos);
    }
    int query(int p,int L,int R,int ql,int qr){
        if(L>=ql&&R<=qr){
            return v[p];
        }
        pushdown(p,L,R);
        int mid=(L+R)>>1;
        if(mid<ql) return query(p<<1|1,mid+1,R,ql,qr);
        else if(mid>=qr) return query(p<<1,L,mid,ql,qr);
        else return query(p<<1,L,mid,ql,qr)+query(p<<1|1,mid+1,R,ql,qr);
    }
    void modify(int p,int L,int R,int pos,int x){
        if(L==R){
            v[p]+=x;
            return;
        }
        pushdown(p,L,R);
        int mid=(L+R)>>1;
        if(pos<=mid) modify(p<<1,L,mid,pos,x);
        else modify(p<<1|1,mid+1,R,pos,x);
        pushup(p);
    }
    void modify(int p,int L,int R,int ql,int qr,int x){
        if(L>=ql&&R<=qr){
            apply(p,L,R,x);
            return;
        }
        pushdown(p,L,R);
        int mid=(L+R)>>1;
        if(mid<ql) modify(p<<1|1,mid+1,R,ql,qr,x);
        else if(mid>=qr) modify(p<<1,L,mid,ql,qr,x);
        else modify(p<<1,L,mid,ql,qr,x),modify(p<<1|1,mid+1,R,ql,qr,x);
        pushup(p);
    }
}T;

int main(void){
    int n;cin >> n;
    for(int i=1;i<=n;i++) cin >> a[i];
    T.build(1,1,n);
    int ql,qr,x;
    T.query(1,1,n,ql,qr);//区间查询
    T.modify(1,1,n,ql,qr,x);//区间修改
}
#include<bits/stdc++.h>
using namespace std;
#define int long long

const int M=1e5+5;

class{
    public:
    int tot;
    int rt[M];
    int v[M*50],ls[M*50],rs[M*50];
    void init(int n){
        tot=0;
        for(int i=0;i<=n;i++){
            rt[i]=0;
        }
        for(int i=0;i<=n*50;i++){
            v[i]=ls[i]=rs[i]=0;
        }
    }
    void pushup(int p){
        v[p]=v[ls[p]]+v[rs[p]];
    }
    void modify(int rt1,int &rt2,int L,int R,int pos,int x){
        rt2=++tot;
        ls[rt2]=ls[rt1];
        rs[rt2]=rs[rt2];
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
    int query(int rt1,int rt2,int L,int R,int ql,int qr){
        if(L>=ql&&R<=qr){
            return v[rt2]-v[rt1];
        }
        int mid=(L+R)>>1;
        if(mid<ql) return query(rs[rt1],rs[rt2],mid+1,R,ql,qr);
        else if(mid>=qr) return query(ls[rt1],ls[rt2],L,mid,ql,qr);
        else return query(ls[rt1],ls[rt2],L,mid,ql,qr)+query(rs[rt1],rs[rt2],mid+1,R,ql,qr);
    }
}T;

signed main(){
    int n,q;cin >> n >> q;
    T.init(n);//记得初始化
    for(int i=1;i<=n;i++){
        int pos,val;cin >> pos >> val;
        T.modify(T.rt[i-1],T.rt[i],1,1e9,pos,val);
    }
    while(q--){
        int l,r,L,R;cin >> l >> r >> L >> R;
        cout << T.query(T.rt[l-1],T.rt[r],1,1e9,L,R) << '\n';
    }
}

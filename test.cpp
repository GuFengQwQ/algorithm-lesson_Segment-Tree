#include <iostream>
#include <algorithm>
using namespace std;

int max_id;

// 写法 1: 标准向下取整
void build_floor(int p, int l, int r) {
    max_id = max(max_id, p);
    if (l == r) return;
    int mid = (l + r) >> 1;
    build_floor(p << 1, l, mid);
    build_floor(p << 1 | 1, mid + 1, r);
}

// 写法 2: 左小右大划分（触发 4N - 5 的 corner case）
void build_ceil_right(int p, int l, int r) {
    max_id = max(max_id, p);
    if (l == r) return;
    int mid = (l + r - 1) >> 1;
    build_ceil_right(p << 1, l, mid);
    build_ceil_right(p << 1 | 1, mid + 1, r);
}

int main() {
    for (int n : {2, 3, 4, 5, 8, 9, 16, 17, 65537}) {
        max_id = 0;
        build_floor(1, 1, n);
        int res1 = max_id;

        max_id = 0;
        build_ceil_right(1, 1, n);
        int res2 = max_id;

        cout << "N = " << n 
             << " | floor max_id = " << res1 
             << " | right-heavy max_id = " << res2 
             << " (4N-5 = " << 4 * n - 5 << ")\n";
    }
    return 0;
}
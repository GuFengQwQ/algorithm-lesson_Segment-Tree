(() => {
  'use strict';
  const local = 'http://127.0.0.1:8765';

  function request(path,body) {
    return new Promise((resolve,reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open(body ? 'POST' : 'GET',local+path);
      xhr.responseType = 'json';
      xhr.timeout = 9000;
      if (body) xhr.setRequestHeader('Content-Type','text/plain;charset=UTF-8');
      const unavailable = () => reject(Error('本地服务未连接。可立即运行实时引擎，或启动 manim_scenes/server.py。'));
      xhr.onerror = unavailable;
      xhr.ontimeout = unavailable;
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) resolve(xhr.response);
        else reject(Error(xhr.response?.error || `渲染服务返回 ${xhr.status}。`));
      };
      xhr.send(body && JSON.stringify(body));
    });
  }

  async function render(data,progress,cancelled) {
    const {job} = await request('/render',data);
    if (!job) throw Error('本地服务没有返回渲染任务。');
    while (!cancelled()) {
      const task = await request(`/jobs/${encodeURIComponent(job)}`);
      if (task.status === 'ready') return task.sections;
      if (task.status === 'error') throw Error(task.error || 'Manim 渲染失败。');
      progress(task.status === 'rendering' ? 'Manim 正在渲染分节影片…' : 'Manim 任务已排队…');
      await new Promise(resolve => setTimeout(resolve,700));
    }
    return null;
  }

  globalThis.ManimPlayer = {render};
})();

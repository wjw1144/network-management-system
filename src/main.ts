//src/main.ts
import { createApp } from "vue";
import App from "./App.vue";
import ElementPlus from "element-plus";
import "element-plus/dist/index.css";
import router from "./router"; // 引入 router 配置
import VueVirtualScroller from "vue-virtual-scroller";
import "vue-virtual-scroller/dist/vue-virtual-scroller.css";

// 全局捕获 ResizeObserver loop 错误，避免控制台报警告
window.addEventListener("error", (event) => {
  if (event.message && event.message.includes("ResizeObserver loop")) {
    event.stopImmediatePropagation();
  }
});

const app = createApp(App);
app.use(VueVirtualScroller);
app.use(ElementPlus);
app.use(router); // 这句要放在 mount 之前！
app.mount("#app");

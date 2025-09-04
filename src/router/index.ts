//src/router/index.ts
import { createRouter, createWebHistory, RouteRecordRaw } from "vue-router";
import HomeView from "../views/HomeView.vue";
import MainLayout from "../views/MainLayout.vue";
import Testlog from "../components/LoginTest.vue";

// 新增：定义设备和配置界面（暂时用简单组件占位）
const ComponentB = () => import("../views/ComponentB.vue"); // ComponentB 页面
const ComponentC = () => import("../views/ComponentC.vue"); // ComponentC 页面

const routes: Array<RouteRecordRaw> = [
  {
    path: "/",
    name: "home",
    component: HomeView,
  },
  {
    path: "/about",
    name: "about",
    // route level code-splitting
    // this generates a separate chunk (about.[hash].js) for this route
    // which is lazy-loaded when the route is visited.
    component: () =>
      import(/* webpackChunkName: "about" */ "../views/AboutView.vue"),
  },
  {
    path: "/component-b", // ComponentB 页面
    name: "componentB",
    component: ComponentB,
  },
  {
    path: "/component-c", // ComponentC 页面
    name: "componentC",
    component: ComponentC,
  },

  {
    path: "/mainlayout_gsm-r",
    name: "mainlayoutgsmr",
    component: MainLayout,
  },

  {
    path: "/mainlayout_5g-r",
    name: "mainlayout5gr",
    component: MainLayout,
  },

  {
    path: "/mainlayout_test",
    name: "mainlayouttest",
    component: MainLayout,
  },

  // 在 router/index.ts 或 router.js 中添加：
  {
    path: "/test-login",
    component: Testlog,
  },
];

const router = createRouter({
  history: createWebHistory(process.env.BASE_URL),
  routes,
});

export default router;

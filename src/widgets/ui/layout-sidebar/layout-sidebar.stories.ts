import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { useEventsStore, useSettingsStore } from "@/shared/stores";
import { EventTypes, LocalStorageKeys, type EventId, type ServerEvent } from "@/shared/types";
import LayoutSidebar from "./layout-sidebar.vue";

export default {
  title: "Widgets/LayoutSidebar",
  component: LayoutSidebar,
  parameters: {
    layout: "fullscreen",
  },
} as Meta<typeof LayoutSidebar>;

export const Collapsed: StoryObj<typeof LayoutSidebar> = {
  render: () => ({
    components: { LayoutSidebar },
    setup() {
      window.localStorage.setItem("sidebar_collapsed", "true");
      document.documentElement.classList.add("sidebar-collapsed");
    },
    template: '<div style="width: 64px; height: 100vh"><LayoutSidebar /></div>',
  }),
};

export const Expanded: StoryObj<typeof LayoutSidebar> = {
  render: () => ({
    components: { LayoutSidebar },
    setup() {
      window.localStorage.setItem("sidebar_collapsed", "false");
      document.documentElement.classList.remove("sidebar-collapsed");
    },
    template: '<div style="width: 224px; height: 100vh"><LayoutSidebar /></div>',
  }),
};

// Every entry with new events. Measured in .storybook/screenshots/check-strip.mjs.
export const CollapsedNew: StoryObj<typeof LayoutSidebar> = {
  render: () => ({
    components: { LayoutSidebar },
    setup() {
      window.localStorage.setItem("sidebar_collapsed", "true");
      window.localStorage.setItem(LocalStorageKeys.SeenEvents, JSON.stringify({ default: {} }));
      document.documentElement.classList.add("sidebar-collapsed");
      const types = Object.values(EventTypes);
      useSettingsStore().availableEvents = types;
      const events = useEventsStore();
      events.projects.available = [{ key: "default", name: "Default", is_default: true }];
      events.projects.activeKey = "default";
      // 5, 24 and 120 of a type in turn.
      events.addList(
        types.flatMap((type, i) =>
          Array.from({ length: [5, 24, 120][i % 3] }, (_, n) => ({
            uuid: `${type}-${n}` as EventId,
            type,
            payload: {},
            timestamp: 1_790_000_000 + n,
            project: "default",
          }) as unknown as ServerEvent<unknown>)
        )
      );
    },
    template: '<div style="width: 64px; height: 100vh"><LayoutSidebar /></div>',
  }),
};

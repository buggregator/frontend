import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { ALL_EVENT_TYPES } from "@/shared/constants";
import { useEventsStore } from "@/shared/stores";
import LayoutPreviewEvents from "./layout-preview-events.vue";

export default {
  title: "Widgets/LayoutPreviewEvents",
  component: LayoutPreviewEvents,
  render: (args) => ({
    components: { LayoutPreviewEvents },
    setup: () => {
      // The server has answered: the welcome, not the skeleton.
      useEventsStore().setListState("ready");
      return { args };
    },
    template: '<LayoutPreviewEvents v-bind="args" />'
  }),
} as Meta<typeof LayoutPreviewEvents>;

export const Default: StoryObj<typeof LayoutPreviewEvents> = {
  args: {
    title: "Page Title",
    type: ALL_EVENT_TYPES
  }
};

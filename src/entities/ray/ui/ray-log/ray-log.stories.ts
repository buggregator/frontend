import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { useRay } from "../../lib";
import { rayColorMock, rayDumpMock, rayZeroMock, rayIntegerMock } from '../../mocks'
import type { RayContentLog } from '../../types'
import RayLog from './ray-log.vue';

const { normalizeRayEvent } = useRay();

export default {
  title: "Entities/Ray/RayLog",
  component: RayLog
} as Meta<typeof RayLog>;

export const Default: StoryObj<typeof RayLog> = {
  args: {
    values: (normalizeRayEvent(rayColorMock).payload.payloads[0].content as RayContentLog).values
  }
}

export const SfDump: StoryObj<typeof RayLog> = {
  args: {
    values: (normalizeRayEvent(rayDumpMock).payload.payloads[0].content as RayContentLog).values
  }
}

export const Zero: StoryObj<typeof RayLog> = {
  args: {
    values: (normalizeRayEvent(rayZeroMock).payload.payloads[0].content as RayContentLog).values
  }
}

export const Integer: StoryObj<typeof RayLog> = {
  args: {
    values: (normalizeRayEvent(rayIntegerMock).payload.payloads[0].content as RayContentLog).values
  }
}

export const EmptyString: StoryObj<typeof RayLog> = {
  args: {
    values: ['']
  }
}

export const SeveralValues: StoryObj<typeof RayLog> = {
  args: {
    values: ['cart total', 84.5, null, false]
  }
}

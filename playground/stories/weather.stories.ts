import preview from '../.storybook/preview'
import Weather from '../screens/weather.vue'
import TrmnlDevice from './TrmnlDevice.vue'
import { devices } from './devices'

const meta = preview.meta({
  title: 'Screens/Weather',
  component: TrmnlDevice,
  args: {
    screen: Weather,
    device: 'og-2bit',
    depth: 'device',
    paper: true,
    maxWidth: 800,
  },
  argTypes: {
    screen: { control: false },
    device: {
      control: 'select',
      options: Object.keys(devices),
    },
    depth: {
      control: 'inline-radio',
      options: ['device', 1, 2, 4],
    },
    maxWidth: { control: { type: 'range', min: 320, max: 1872, step: 8 } },
  },
})

export const OG = meta.story({
  name: 'TRMNL OG (1-bit)',
  args: { device: 'og' },
})

export const OG2Bit = meta.story({
  name: 'TRMNL OG (2-bit)',
  args: { device: 'og-2bit' },
})

export const X = meta.story({
  name: 'TRMNL X (4-bit)',
  args: { device: 'x' },
})

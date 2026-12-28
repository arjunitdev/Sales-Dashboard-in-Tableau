// Tree-shaken ECharts: only the charts and components this dashboard uses.
import * as echarts from 'echarts/core'
import { BarChart, HeatmapChart, LineChart, MapChart } from 'echarts/charts'
import { GridComponent, MarkAreaComponent, MarkLineComponent, TooltipComponent, VisualMapContinuousComponent } from 'echarts/components'
import { SVGRenderer } from 'echarts/renderers'

echarts.use([
  BarChart,
  HeatmapChart,
  LineChart,
  MapChart,
  GridComponent,
  MarkAreaComponent,
  MarkLineComponent,
  TooltipComponent,
  VisualMapContinuousComponent,
  SVGRenderer,
])

export { echarts }
export type { EChartsCoreOption as EOption } from 'echarts/core'

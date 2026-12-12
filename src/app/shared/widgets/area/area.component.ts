import { Component, Input } from '@angular/core';
import * as Highcharts from 'highcharts';
import exporting from 'highcharts/modules/exporting';

exporting(Highcharts);

@Component({
  selector:'app-widget-area',standalone:false,
  templateUrl:'./area.component.html',styleUrls:['./area.component.scss']
})
export class AreaComponent {
  readonly Highcharts = Highcharts;
  options: Highcharts.Options = {};
  @Input() set chartOptions(value: Highcharts.Options) {
    if (!value) return;
    const axes = <T extends Highcharts.AxisOptions>(axis: T | T[]): T[] =>
      (Array.isArray(axis) ? axis : [axis || {} as T]).map(item => Highcharts.merge(item, {
        title:{text:null},labels:{style:{color:'var(--muted)',fontSize:'12px'}},
        lineColor:'var(--line)',tickColor:'var(--line)',gridLineColor:'var(--line)'
      }));
    this.options = {
      ...value,
      chart:{...value.chart,backgroundColor:'transparent',height:248,animation:false,style:{fontFamily:'inherit'}},
      title:{text:null}, credits:{enabled:false}, accessibility:{enabled:false},
      colors:['#635bff','#0d9488'],xAxis:axes(value.xAxis),yAxis:axes(value.yAxis),
      legend:{align:'left', margin:8,itemStyle:{color:'var(--muted)',fontWeight:'500'},itemHoverStyle:{color:'var(--text)'}},
      plotOptions:{series:{animation:false,lineWidth:2,marker:{enabled:false}},area:{fillOpacity:.06}},
      tooltip:{...value.tooltip,backgroundColor:'var(--surface)',borderColor:'var(--line)',style:{color:'var(--text)'}},
      exporting:{...value.exporting,buttons:{contextButton:{theme:{fill:'transparent'},symbolStroke:'var(--muted)'}}}
    };
  }

  get categories() {
    const axis = Array.isArray(this.options.xAxis) ? this.options.xAxis[0] : this.options.xAxis;
    return axis?.categories || [];
  }
}

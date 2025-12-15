

<template>
  <div class="scichart-container">
    <div v-for="item in 2" :key="item" :id="`lineChart${item}`" class="chartRef"></div>
  </div>
  <!-- <div class="btns"> -->
    <!-- <button @click="stopUpdateChart(1)">{{ btn1Str }}</button> -->
    <!-- <button @click="stopUpdateChart(2)">{{ btn2Str }}</button> -->
  <!-- </div> -->
</template>
<script setup>
import { onMounted, onUnmounted} from 'vue';
import { getChartsInitializationAPI } from './hooks/SciChart2D.js';

const chartsInitializationAPI = getChartsInitializationAPI();
const {
    initJustLineCharts,
    initJustLineCharts2,
  } = chartsInitializationAPI;
  let chart1Ref = null;
  let chart2Ref = null;
  // const isUpdateChart1=ref(false)
  // const isUpdateChart2=ref(false)
  // const btn1Str=computed(()=>isUpdateChart1.value?'START':'STOP')
  // const btn2Str=computed(()=>isUpdateChart2.value?'START':'STOP')
  const createChart1 = async () => {
    chart1Ref = await initJustLineCharts('lineChart1');
  };
  const createChart2 = async () => {
    chart2Ref = await initJustLineCharts2('lineChart2');
  };
  //   创建图表表面
  const create = async () => {
    const charts = await Promise.all([
      createChart1(),
      createChart2()
    ]);
    const destructor = () => {
      charts.forEach(({ sciChartSurface }) => sciChartSurface.delete());
    };
    return destructor;
  }
  const initChart = async () => {
    // startMemoryMonitor();
    await create();
  }
  onMounted(() => {
    initChart();
  });
  onUnmounted(() => {
    if (chart1Ref) {
      chart1Ref.stopAllTimers(); // SciChart 必须手动销毁 WASM 实例
      chart1Ref = null;
    }
    if(chart2Ref){
      chart2Ref.stopAllTimers();
      chart2Ref = null;
    }
  });
</script>

<style scoped>
  .scichart-container {
    width: 100%;
    height: 100vh;
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    justify-items: stretch;
    background-color: rgba(0, 0, 0, 1);
  }
  .chartRef{
    flex: auto; 
    flex-basis: 30%;
    min-width: 200px;
    height: auto;
  }
  .btns {
    padding-top: 20px;
    button {
      min-width: 80px;
      height: 32px;
      color: #fff;
      border: none;
      border-radius: 4px;
      cursor: pointer;
      padding: 0px 10px;
      &:first-child {
        margin-right: 20px;
        background: linear-gradient(113deg, #50c7e0 2%, #007dff 101%);
      }
      &:last-child {
        background: linear-gradient(135deg, #ec0f6c 0%, #ff3d57 100%);
      }
    }
  }
</style>

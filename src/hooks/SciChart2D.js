import {
    EAutoRange,
    EAnimationType,
    FastLineRenderableSeries,
    NumericAxis,
    SciChartSurface,
    Thickness,
    XyDataSeries
} from "scichart";
// import { theme } from "./chartTheme";
import { appTheme  } from "./theme";
import ExampleDataProvider from "./ExampleDataProvider.js"
import {RandomWalkGenerator} from "./RandomWalkGenerator"
import {MemoryLeakMonitor} from "./MemoryLeakMonitor"
export const getChartsInitializationAPI = () => {
    const createChartCommon = async (divId, title, isVertical) => {
        SciChartSurface.setRuntimeLicenseKey("2qHiYlDDVkdg/CGEetAaLwxk7gJXg9U4ntBfNji+N8lQMV2Gyt5aifYm/EetU71/E1ah/loltaNnunQJ6GDJvaOCr2fInq9DtsJFZgKpL0V8bXS5Bud98xAS0gOqbgKAuyaYe3LBE2BIdydBgcY9u7hD5KjLmbOfH39AIdWYOlkYIymVz2qCY2V+mXY0NX4ApdxjLfqgGWPSx/EYduAdRH95V4JUPPr9e6D8jfF2kQOYsGEWwdRwnu2WE2MxoZzuuIi2re1bKwabaKZl5O5Ei0keV5NwPA8FChl11gG27VZ2IlVYwvhEYBVrO/5tbdpxMXmBq+qnezE8SEUjNuz2swA535TbDnUvHwi74Vx1USzDYyChzYdtkY+E3bjB+jOrvTS7vVymNDF8RdtdT3pMVwbgqYyoVjjLPNaNDCCxrkEPB/Vik1Azmt+45maeCPbyZ0uqY25Wa4ijqy5MMeXXMpx0d5KH4k+pd0XbsYSdZ2j9uqKnemedAsempUUzWqQq+oK4uaWPQFGxMxOdZt0yz1r/ZLSZ4ri0lYx32PXZVUER6T8WR6a5GlJDA5tnUlKSsPLeIonfbogiXDP4N0LvNGSC6hI+uWoKi5Wt1y64ox4zCNeoQs4KbHF81+WyMH+jYHf2zT+9h2TG");
        // Create a SciChartSurface
        const { sciChartSurface, wasmContext } = await SciChartSurface.create(divId, {
            theme:appTheme.SciChartJsTheme,
            padding: new Thickness(5, 5, 5, 5),
            title,
            disableAspect: true,
            titleStyle: {
                placeWithinChart: true,
                color: appTheme.ForegroundColor + "C4",
                fontSize: 16,
            },
        });
        sciChartSurface.background = "transparent";
        // 配置X/Y轴（关闭自动范围，适配随机数据）
        const xAxis = new NumericAxis(wasmContext, {
            axisTitle: "随机无序X轴",
            autoRange: EAutoRange.Always, // 自动适配随机数据范围
            // maxAutoTicks: 5,
            drawGridLines: true
        });
        sciChartSurface.xAxes.add(xAxis);

        // const yAxis = new NumericAxis(wasmContext, { maxAutoTicks: 5, growBy: new NumberRange(0.05, 0.25) });
        const yAxis = new NumericAxis(wasmContext, {
            axisTitle: "随机Y轴",
            autoRange: EAutoRange.Always
        });
        sciChartSurface.yAxes.add(yAxis);
        return { sciChartSurface, wasmContext };
    };
    const createLineData = (whichSeries) => {
        const data = whichSeries === 0 ?ExampleDataProvider.getFourierSeries(5.0, 0.5,50000):ExampleDataProvider.getFourierSeriesZoomed(1.0, 0.1,5,5.1,10000);
        return {
            xValues: data.xValues,
            yValues: data.yValues.map((y) => (whichSeries === 0 ? y : whichSeries === 1 ? y * 1.1 : y * 1.5)),
        };
    };
     // 初始化并启动内存泄漏监控
     const memoryMonitor = new MemoryLeakMonitor({
        checkInterval: 200, // 每2秒检查一次内存
        leakThreshold: 100, // 内存增长超过20%判定为泄漏
        alertAfter: 3, // 连续3次超过阈值才告警
        maxHistory: 50 // 保留50条历史记录
    });
    // const randomWalkGenerators = [1, 2, 3].map((_) => {
    //     return new RandomWalkGenerator(0);
    // });
    const randomRef =  new RandomWalkGenerator(0);
    // 初始化随机游走生成器
    const randomWalkGenerators = {
        _seed: undefined,
        last: 0,
        i: 0,
        bias: 0,
        nextSeeded: () => Math.floor(Math.random() * 2147483647) + 1,
        getRandomWalkSeries: randomRef.getRandomWalkSeries,
        reset:randomRef.reset
    };
    // let timerId=null;
    /**
 * 新增：滑动平均平滑函数（核心！减少数据毛刺）
 * @param {number[]} data 原始数据
 * @param {number} windowSize 滑动窗口大小（越大越平滑，建议5-20）
 * @returns {number[]} 平滑后的数据
 */
const smoothData = (data, windowSize = 10) => {
    if (data.length <= windowSize) return data;
    const smoothed = [];
    // 前windowSize-1个点用前向平均
    for (let i = 0; i < windowSize - 1; i++) {
        let sum = 0;
        for (let j = 0; j <= i; j++) sum += data[j];
        smoothed.push(sum / (i + 1));
    }
    // 中间点用滑动窗口平均
    for (let i = windowSize - 1; i < data.length; i++) {
        let sum = 0;
        for (let j = i - windowSize + 1; j <= i; j++) sum += data[j];
        smoothed.push(sum / windowSize);
    }
    return smoothed;
};

/**
 * 初始化折线图并持续更新
 * @param {HTMLElement} rootElement 图表挂载根元素
 * @returns { object } 图表实例+定时器
 */
const initJustLineCharts = async (rootElement) => {
    const numberOfPointsPerTimerTick = 50000; // 1,000 points every timer tick
    const timerInterval = 50; // timer tick every 50 milliseconds
    // const maxPoints = 1e6; // max points for a single series before the demo stops
    // const memoryLogInterval = 1000; // 内存打印间隔（1秒，避免日志刷屏）
    const smoothWindowSize = 10; // 滑动窗口大小（可调，越大越平滑）
    const { sciChartSurface, wasmContext } = await createChartCommon(rootElement, "Line Chart");
    // 生成50000个随机无序X值
    const xValues = ExampleDataProvider.generateRandomUnorderedXValues(50000, 1, 50000);

    // 生成配套的Y值（数量与X一致，随机范围0~1000）
    const yValues = Array.from({ length: 50000 }, () => 
        Number((Math.random() * 1000).toFixed(2))
    );
    const xyDataSeries = new XyDataSeries(wasmContext, {
        xValues: xValues,
        yValues: yValues,
        isSorted: false // 必须关闭排序，保留原始无序性
    });
    const lineSeries = new FastLineRenderableSeries(wasmContext, {
        dataSeries: xyDataSeries,
        stroke: appTheme.VividSkyBlue,
        strokeThickness: 1,
    })
    sciChartSurface.renderableSeries.add(lineSeries);
    // 配置Y轴自动适配范围
    // sciChartSurface.yAxes.get(0).autoRange = EAutoRange.Always;
    // sciChartSurface.xAxes.get(0).autoRange = EAutoRange.Never;
    // 可选：坐标轴也开启抗锯齿
// sciChartSurface.xAxes.get(0).renderingOptions.antiAliasing = true;
// sciChartSurface.yAxes.get(0).renderingOptions.antiAliasing = true;
    const updateFunc = () => {
        try {
        const { xValues, yValues } = randomWalkGenerators.getRandomWalkSeries(numberOfPointsPerTimerTick);
        // 对Y值做滑动平均平滑
        xyDataSeries.clear()
        xyDataSeries.appendRange(xValues, yValues);
            // 强制重绘（确保数据实时渲染）
        sciChartSurface.invalidateElement();
        // timerId = setTimeout(updateFunc, timerInterval);
        }catch(error){
            console.error('图表数据更新失败：', error);
        }
    };
    let dataTimerId = setInterval(updateFunc, timerInterval);
    console.log(`左表数据更新定时器已启动（ID: ${dataTimerId}，间隔: ${timerInterval}ms）`);
    const stopAllTimers = () => {
        clearInterval(dataTimerId);
        dataTimerId=null;
        // memoryMonitor.stop(); // 停止内存监控
        // clearInterval(memoryTimerId);
        // 清空数据序列（释放内存）
        xyDataSeries.clear();
        console.log(' 左表所有定时器已停止，数据序列已清空');
    };
    // 监听页面卸载事件（自动清理）
    window.addEventListener('beforeunload', stopAllTimers);
    return { 
        sciChartSurface, 
        wasmContext,
        dataTimerId,
        memoryMonitor,
        stopAllTimers // 暴露停止方法，外部可调用 
    };
};
const initJustLineCharts2 = async (rootElement) => {
    // 1. 创建图表基础实例
    const { sciChartSurface, wasmContext } = await createChartCommon(rootElement, "Simple Line Chart");
    // 2. 初始化数据和配置
    let initialData = createLineData(2);
    // let timer=null;
    const numberOfPointsPerTimerTick = 10000; // 每次定时器生成的点数
    const timerInterval = 10; // 定时器间隔（毫秒）
    // 3. 创建XY数据序列（核心：后续更新数据需操作这个实例）

    const xyDataSeries = new XyDataSeries(wasmContext, {
        xValues: initialData.xValues,
        yValues: initialData.yValues
    });
    // 4. 创建线图系列并添加到图表
    const lineSeries = new FastLineRenderableSeries(wasmContext, {
        dataSeries: xyDataSeries,
        stroke: appTheme.VividPink,
        strokeThickness: 3,
        opacity: 1,
        animation: {
            type: EAnimationType.Sweep,
            options: { duration: 500 },
        },
    })
    sciChartSurface.renderableSeries.add(lineSeries);
        // 5. 配置Y轴自动适配范围（保证新数据始终可见）
    sciChartSurface.yAxes.get(0).autoRange = EAutoRange.Always;
    sciChartSurface.xAxes.get(0).autoRange = EAutoRange.Never;
        // 6. 定义数据更新函数
    const updateChartData = () => {
        try {
            // 生成新的随机游走数据
            const { xValues, yValues } = randomWalkGenerators.getRandomWalkSeries(numberOfPointsPerTimerTick);
            
            // 清空原有数据并添加新数据（SciChart推荐的更新方式）
            xyDataSeries.clear();
            xyDataSeries.appendRange(xValues, yValues);

            // 可选：强制重绘（部分场景下需要）
            sciChartSurface.invalidateElement();
        } catch (error) {
            console.error("更新图表数据失败：", error);
        }
    };
    const stopAllTimers = () => {
        clearInterval(timer);
        timer = null;
        xyDataSeries.clear();
        randomWalkGenerators.reset();
        // Disable autoranging on X when the demo is paused. This allows zooming and panning
        // sciChartSurface.xAxes.get(0).autoRange = EAutoRange.Once;
        console.log('右边表所有定时器已停止，数据序列已清空'); 
    };
    
        // 7. 启动重复定时器（持续更新）
    let timer = setInterval(updateChartData, timerInterval);
    console.log(`右表数据更新定时器已启动（ID: ${timer}，间隔: ${timerInterval}ms）`);

    return { 
        sciChartSurface, 
        wasmContext,
        timer, // 暴露定时器，便于后续清除
        stopAllTimers// 提供停止更新的方法 };
    }
};

// 开启内存监控
const startMemoryMonitor=()=>{ 
    // 启动内存监控定时器（单独控制打印频率）
    memoryMonitor.start();
    // 暴露到window，方便控制台调试
    window.memoryMonitor = memoryMonitor;
}
return {
    initJustLineCharts,
    initJustLineCharts2,
    startMemoryMonitor
};
}
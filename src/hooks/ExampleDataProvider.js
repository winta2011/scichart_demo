/**
 * 
 * @param {*} amplitude 整体振幅（控制波形的高度）
 * @param {*} phaseShift 相位偏移（控制波形左右平移）
 * @param {*} count 生成的坐标点数量（默认 5000，点数越多波形越平滑）
 * @returns 
 */
const getFourierSeries=(amplitude, phaseShift, count= 5000)=> {
    const xValues = [];
    const yValues = [];

    for (let i = 0; i < count; i++) {
        const time = (10 * i) / count;
        const wn = (2 * Math.PI) / (count / 10);

        xValues.push(time);
        yValues.push(
            Math.PI *
                amplitude *
                (Math.sin(i * wn + phaseShift) +
                    0.33 * Math.sin(i * 3 * wn + phaseShift) +
                    0.2 * Math.sin(i * 5 * wn + phaseShift) +
                    0.14 * Math.sin(i * 7 * wn + phaseShift) +
                    0.11 * Math.sin(i * 9 * wn + phaseShift) +
                    0.09 * Math.sin(i * 11 * wn + phaseShift))
        );
    }

    return { xValues, yValues };
}
const getFourierSeriesZoomed=(amplitude,phaseShift,xStart, xEnd,count= 5000)=>{
    const fourierData = getFourierSeries(amplitude, phaseShift, count);
    let index0 = 0;
    let index1 = count;
    for (let i = 0; i < count; i++) {
        if (fourierData.xValues[i] > xStart && index0 === 0) index0 = i;
        if (fourierData.xValues[i] > xEnd && index1 === count) {
            index1 = i;
            break;
        }
    }

    const xValues= fourierData.xValues.filter((_, i) => i >= index0 && i < index1);
    const yValues= fourierData.yValues.filter((_, i) => i >= index0 && i < index1);
    return { xValues, yValues };
}
/**
 * 生成指定数量的随机无序数值（无重复，避免坐标点重叠）
 * @param count 生成数量
 * @param min 最小值
 * @param max 最大值
 * @returns 随机无序数值数组
 */
export const generateRandomUnorderedXValues = (count, min = 1, max = 50000) => {
    // 若范围不足，自动扩大最大值（避免无法生成不重复数据）
    const actualMax = Math.max(max, min + count - 1);
    const randomSet = new Set();

    // 生成不重复的随机数
    while (randomSet.size < count) {
        // 生成 min ~ actualMax 之间的随机数，保留2位小数
        const randomNum = Number((Math.random() * (actualMax - min) + min).toFixed(2));
        randomSet.add(randomNum);
    }

    // 转换为数组（Set本身无序，直接转数组即实现无序）
    const xValues = Array.from(randomSet);
    
    // 额外打乱一次（强化无序性，可选）
    xValues.sort(() => Math.random() - 0.5);

    return xValues;
};

export default {getFourierSeriesZoomed,getFourierSeries,generateRandomUnorderedXValues}






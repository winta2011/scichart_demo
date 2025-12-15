/**
 * 内存泄漏监控核心类
 */
export class MemoryLeakMonitor {
    constructor(options = {}) {
        // 配置项
        this.config = {
            checkInterval: 1000, // 内存检查间隔（ms）
            baselineSamples: 5, // 基线采样次数（取前N次平均值作为基线）
            leakThreshold: 0.2, // 内存增长率阈值（20%）：超过则判定泄漏
            maxHistory: 100, // 最大内存历史记录数
            alertAfter: 5, // 连续N次超过阈值才告警（避免误判）
            ...options
        };

        // 状态变量
        this.memoryHistory = []; // 内存历史记录 [{ timestamp, used: 数值(MB), total: 数值(MB) }]
        this.baseline = 0; // 内存基线（初始平均值）
        this.baselineCollected = false; // 是否已采集基线
        this.leakAlertCount = 0; // 连续超过阈值的次数
        this.isLeaking = false; // 是否判定为泄漏

        // 绑定this
        this.collectMemory = this.collectMemory.bind(this);
        this.analyzeTrend = this.analyzeTrend.bind(this);
        this.takeSnapshot = this.takeSnapshot.bind(this);
    }

    /**
     * 采集内存数据（兼容浏览器/Node）
     */
    collectMemory() {
        const memoryInfo = {
            timestamp: Date.now(),
            used: 0,
            total: 0,
            type: 'unknown'
        };

        // 浏览器环境（Chrome/Edge）
        if (window.performance && window.performance.memory) {
            const { usedJSHeapSize, totalJSHeapSize } = window.performance.memory;
            memoryInfo.used = (usedJSHeapSize / 1024 / 1024).toFixed(2) * 1;
            memoryInfo.total = (totalJSHeapSize / 1024 / 1024).toFixed(2) * 1;
            memoryInfo.type = 'browser_js_heap';
        }
        // Node环境
        else if (typeof process !== 'undefined' && process.memoryUsage) {
            const { heapUsed, heapTotal } = process.memoryUsage();
            memoryInfo.used = (heapUsed / 1024 / 1024).toFixed(2) * 1;
            memoryInfo.total = (heapTotal / 1024 / 1024).toFixed(2) * 1;
            memoryInfo.type = 'node_heap';
        }

        // 记录历史（只保留最新maxHistory条）
        this.memoryHistory.push(memoryInfo);
        if (this.memoryHistory.length > this.config.maxHistory) {
            this.memoryHistory.shift();
        }

        // 采集基线（前baselineSamples次）
        if (!this.baselineCollected && this.memoryHistory.length >= this.config.baselineSamples) {
            this.baseline = this.memoryHistory
                .slice(0, this.config.baselineSamples)
                .reduce((sum, item) => sum + item.used, 0) / this.config.baselineSamples;
            this.baselineCollected = true;
            console.log(`内存基线已建立：${this.baseline.toFixed(2)} MB`);
        }

        return memoryInfo;
    }

    /**
     * 分析内存趋势，判断是否泄漏
     */
    analyzeTrend() {
        if (!this.baselineCollected) return;
         // 获取当前格式化时间（YYYY-MM-DD HH:mm:ss）
        const currentTime = new Date().toLocaleString('zh-CN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false
        }).replace(/\//g, '-'); // 兼容部分浏览器的日期分隔符
        const latest = this.memoryHistory[this.memoryHistory.length - 1];
        const growthRate = (latest.used - this.baseline) / this.baseline; // 内存增长率

        // 打印趋势日志
        // console.log(`内存趋势 | 基线: ${this.baseline.toFixed(2)} MB | 当前: ${latest.used.toFixed(2)} MB | 增长率: ${(growthRate * 100).toFixed(2)}%`);
        console.log(`[${currentTime}] 内存趋势 | 基线: ${this.baseline.toFixed(2)} MB | 当前: ${latest.used.toFixed(2)} MB | 增长率: ${(growthRate * 100).toFixed(2)}%`);
        // 判定泄漏：增长率超过阈值，且连续多次
        if (growthRate > this.config.leakThreshold) {
            this.leakAlertCount++;
            if (this.leakAlertCount >= this.config.alertAfter && !this.isLeaking) {
                this.isLeaking = true;
                 // 泄漏告警（醒目日志，添加时间戳）
                console.error(`[${currentTime}] 检测到内存泄漏！`);
                console.error(`[${currentTime}]    - 基线内存：${this.baseline.toFixed(2)} MB`);
                console.error(`[${currentTime}]    - 当前内存：${latest.used.toFixed(2)} MB`);
                console.error(`[${currentTime}]    - 增长率：${(growthRate * 100).toFixed(2)}%（超过阈值 ${this.config.leakThreshold * 100}%）`);
                console.error(`[${currentTime}]    - 内存历史曲线：`, this.memoryHistory.map(item => item.used));
            }
        } else {
            // 恢复正常
            this.leakAlertCount = 0;
            if (this.isLeaking) {
                this.isLeaking = false;
                console.log(`[${currentTime}] 内存已恢复正常，泄漏告警解除`);
            }
        }
    }

    /**
     * 手动触发内存快照（Chrome DevTools中查看）
     * 用法：在控制台执行 window.memoryMonitor.takeSnapshot()
     */
    takeSnapshot() {
        if (window.performance && window.performance.memory) {
            console.log(`触发内存快照（请在Chrome DevTools > Memory中手动捕获）`);
            // 浏览器需手动在DevTools中捕获快照，代码无法自动触发
        } else {
            console.warn(`❌ 当前环境不支持内存快照`);
        }
    }

    /**
     * 启动监控
     */
    start() {
        this.timer = setInterval(() => {
            this.collectMemory();
            this.analyzeTrend();
        }, this.config.checkInterval);
        console.log(`内存泄漏监控已启动（检查间隔：${this.config.checkInterval}ms）`);
    }

    /**
     * 停止监控
     */
    stop() {
        clearInterval(this.timer);
        this.memoryHistory = [];
        this.baselineCollected = false;
        this.isLeaking = false;
        console.log(`内存泄漏监控已停止`);
    }

    /**
     * 获取内存历史数据（用于可视化）
     */
    getHistory() {
        return [...this.memoryHistory];
    }
}
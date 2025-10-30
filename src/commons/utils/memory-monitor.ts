import numeral from 'numeral';
import v8 from 'v8';

export function fData(number) {
  return numeral(number).format('0.0 b');
}

export class MemoryMonitor {
  static getHeapStatistics() {
    const stats = v8.getHeapStatistics();
    return {
      heapSizeLimitGB: (stats.heap_size_limit / 1024 ** 3).toFixed(2),
      totalHeapSizeMB: (stats.total_heap_size / 1024 ** 2).toFixed(2),
      usedHeapSizeMB: (stats.used_heap_size / 1024 ** 2).toFixed(2),
      heapUsagePercent: (
        (stats.used_heap_size / stats.heap_size_limit) *
        100
      ).toFixed(2),
    };
  }

  static getProcessMemory() {
    const usage = process.memoryUsage();
    return {
      rss: `${(usage.rss / 1024 ** 2).toFixed(2)} MB`, // Total memory
      heapTotal: `${(usage.heapTotal / 1024 ** 2).toFixed(2)} MB`,
      heapUsed: `${(usage.heapUsed / 1024 ** 2).toFixed(2)} MB`,
      external: `${(usage.external / 1024 ** 2).toFixed(2)} MB`, // C++ objects
      arrayBuffers: `${(usage.arrayBuffers / 1024 ** 2).toFixed(2)} MB`, // Buffers
    };
  }

  static logMemoryUsage(context: string) {
    console.log(`[${context}] Memory Usage:`, this.getProcessMemory());
    console.log(`[${context}] Heap Stats:`, this.getHeapStatistics());
  }

  static setupPeriodicMonitoring(intervalMs: number = 60000) {
    setInterval(() => {
      const heapStats = this.getHeapStatistics();
      const processMemory = this.getProcessMemory();

      // Alert if heap usage exceeds 80%
      if (parseFloat(heapStats.heapUsagePercent) > 80) {
        console.warn('⚠️  High memory usage detected!', heapStats);
      }

      console.log('📊 Periodic Memory Check:', {
        heapUsage: heapStats.heapUsagePercent + '%',
        heapUsed: processMemory.heapUsed,
        rss: processMemory.rss,
      });
    }, intervalMs);
  }
}

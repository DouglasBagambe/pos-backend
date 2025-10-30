module.exports = {
    apps: [
      {
        name: 'bpos',
        script: '/opt/projects/bpos/api/dist/main.js',
        instances: 4,
        autorestart: true,
        watch: false,
        max_memory_restart: '5G', // Restart if the memory usage exceeds this value
        env: {...process.env},
        log_date_format: '', // Format for log timestamps
        error_file: '/opt/logs/bpos/pm2/err.log', // Path to error log file
        out_file: '/opt/logs/bpos/pm2/out.log', // Path to standard output log file
        combine_logs: true,
        pre_deploy: 'yarn build',
      },
    ],
  };


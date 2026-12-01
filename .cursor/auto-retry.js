
const chunks = [];

process.stdin.on("data", chunk => chunks.push(chunk));

process.stdin.on("end", () => {
  try {
    const input = JSON.parse(
      Buffer.concat(chunks).toString("utf8")
    );

    const { status, loop_count = 0 } = input;

    // 只处理 Agent 异常结束，不干预正常完成和用户主动取消
    if (status !== "error" || loop_count >= 2) {
      process.stdout.write("{}");
      return;
    }

    process.stdout.write(JSON.stringify({
      followup_message:
        "刚才的执行可能发生了异常中断。请检查当前任务进度、实际代码修改和已有执行结果。如果任务尚未完成，从中断位置继续执行，不要重复已经完成的工作。如果任务已经完成，请直接汇报最终结果。"
    }));

  } catch (error) {
    process.stdout.write("{}");
  }
});

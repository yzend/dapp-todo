import { ReactNode, useCallback, useEffect, useState } from "react";
import {
  readContract,
  writeContract,
  waitForTransactionReceipt,
} from "wagmi/actions";
import { web3Config } from "../config/web3Config";
import contractABI from "../artifacts/contracts/TodoContract.sol/TodoContract.json";
import { formatEther, parseEther } from "viem";
import {
  type BaseError,
  useBalance,
  useWaitForTransactionReceipt,
  useWriteContract,
  useBlockNumber,
  useAccount,
} from "wagmi";
import { Button, Input, Table, message, Tag, Tooltip, TableProps } from "antd";
import { timestampToDate } from "../utils";

interface DataType {
  id: string;
  key: string;
  author: string;
  message: number;
  timestamp: string;
}

export default function TodoList() {
  const contractAddress = import.meta.env
    .VITE_CONTRACT_ADDRESS as `0x${string}`;
  const { address, isConnected, chainId } = useAccount();

  const { data: balanceData } = useBalance({ address });
  const { data: blockNumber } = useBlockNumber({ watch: true });

  // #region 获取合约余额
  const [amount, setAmount] = useState<string>("0.0");
  const getBalance = useCallback(async () => {
    // 检查是否已连接钱包
    if (!isConnected) {
      console.warn("钱包未连接，无法读取合约余额");
      return;
    }
    try {
      const res = await readContract(web3Config, {
        address: contractAddress,
        abi: contractABI.abi,
        functionName: "getBalance",
      });
      const amount = res?.toString()
        ? formatEther(res as bigint) || "0.0"
        : "0.0";
      setAmount(amount);
    } catch (error) {
      // 检查是否是合约地址不存在的问题
      if (error instanceof Error) {
        if (
          error.message.includes("returned no data") ||
          error.message.includes("0x")
        ) {
          console.error(
            "可能的原因：合约地址在该链上不存在或不是有效的合约地址"
          );
          console.error("当前链 ID:", chainId);
          console.error("合约地址:", contractAddress);
        }
      }
    }
  }, [contractAddress, isConnected, chainId]);

  useEffect(() => {
    // 只有在连接钱包后才调用
    if (isConnected) {
      getBalance();
    }
  }, [isConnected, getBalance]);
  // #endregion
  // 获取合约余额

  // #region 获取待办事项列表
  const columns: TableProps<DataType>["columns"] = [
    {
      title: "编号",
      dataIndex: "id",
      key: "id",
      render: (text) => <span>{text.toString()}</span>,
    },
    {
      title: "接收者",
      dataIndex: "author",
      key: "author",
    },
    {
      title: "消息",
      dataIndex: "message",
      key: "message",
    },
    {
      title: "时间戳",
      dataIndex: "timestamp",
      key: "timestamp",
      render: (text) => <span>{timestampToDate(Number(text))}</span>,
    },
  ];
  const [messageApi, contextHolder] = message.useMessage();
  const [loading, setLoading] = useState<boolean>(false);
  const [todoList, setTodoList] = useState<DataType[]>([]);
  const getTodoList = useCallback(async () => {
    setLoading(true);
    setTodoList([]);
    try {
      const result = await readContract(web3Config, {
        address: contractAddress,
        abi: contractABI.abi,
        functionName: "getTodoList",
      });
      console.log("读取消息列表", result);
      const arr = result as DataType[];
      if (arr && arr.length) {
        const dataSource = arr
          .map((item: DataType) => {
            return {
              key: item.id.toString(),
              id: item.id.toString(),
              author: item.author,
              message: item.message,
              timestamp: item.timestamp.toString(),
            };
          })
          .sort((a, b) => Number(b.timestamp) - Number(a.timestamp));

        setTodoList(dataSource);
      }
      setLoading(false);
    } catch (error) {
      setLoading(false);
      console.error("error", error);
      messageApi.open({
        type: "error",
        duration: 4,
        content: `读取消息列表失败：${
          (error as BaseError)?.details || (error as BaseError)?.shortMessage
        }`,
      });
    }
  }, [contractAddress, messageApi]);

  useEffect(() => {
    getTodoList();
  }, []);
  const showTotal: (total: number, range: [number, number]) => ReactNode = (
    total
  ) => {
    return <div>共 {total} 条数据</div>;
  };
  // #endregion

  // #region 发送消息
  const {
    data: hash,
    error,
    isPending,
    writeContractAsync,
  } = useWriteContract();
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [msg, setMsg] = useState<string>("");

  const publishMsg = async () => {
    setIsLoading(true);
    try {
      const result = await writeContractAsync({
        abi: contractABI.abi,
        address: contractAddress,
        functionName: "published",
        args: [msg.trim()],
        value: parseEther("0.1"),
      });
      setMsg("");
      console.log("发布消息", result);
      messageApi.open({
        type: "success",
        content: "发布消息成功",
      });
    } catch (error) {
      console.error("error", error);
      messageApi.open({
        type: "error",
        duration: 4,
        content: `发布消息失败：${(error as BaseError)?.details}`,
      });
    }
  };

  // #endregion

  // #region 提款
  const [withdrawAmount, setWithdrawAmount] = useState<string>("");
  const [isWithdraw, setWithdraw] = useState<boolean>(false);

  const getWithdraw = async () => {
    setWithdraw(true);
    try {
      // 如果用户输入了金额，则转换为 wei；否则传递 0（提取全部余额）
      const amount = withdrawAmount.trim()
        ? parseEther(withdrawAmount.trim())
        : 0n;

      const result = await writeContract(web3Config, {
        abi: contractABI.abi,
        address: contractAddress,
        functionName: "withdraw",
      });

      console.log("发起提款", result);
      const txReceipt = await waitForTransactionReceipt(web3Config, {
        hash: result,
      });
      console.log("等待提款", txReceipt);
      if (txReceipt.status === "success") {
        messageApi.open({
          type: "success",
          duration: 4,
          content: "提款成功",
        });
        setWithdrawAmount(""); // 清空输入框
        getBalance(); // 刷新余额
      }
      setWithdraw(false);
    } catch (error) {
      setWithdraw(false);
      console.error("error", error);
      messageApi.open({
        type: "error",
        duration: 4,
        content: `提款失败：${
          (error as BaseError)?.details || (error as BaseError)?.shortMessage
        }`,
      });
    }
  };
  // #endregion
  return (
    <div>
      {contextHolder}
      <h1>Todo List</h1>
      {!isConnected && <p>请先连接钱包</p>}
      {isConnected && <p>当前链 ID: {chainId}</p>}
      合约余额：{amount} {balanceData?.symbol}
      <div>
        用户账户余额
        {isConnected && balanceData?.value
          ? formatEther(balanceData?.value as bigint)
          : "0.0"}
        {balanceData?.symbol}
      </div>
      <div className="item">
        <span>
          当前区块高度：{isConnected ? blockNumber?.toString() || "-" : "-"}
        </span>
      </div>
      <div className="withdraw-module">
        <Input
          type="number"
          placeholder="提款金额（留空提取全部）"
          value={withdrawAmount}
          onChange={(e) => setWithdrawAmount(e.target.value)}
          style={{ width: 200, marginRight: 8 }}
          disabled={!isConnected || isWithdraw}
        />
        <Button
          type="primary"
          onClick={getWithdraw}
          loading={isWithdraw}
          disabled={!isConnected}
        >
          我要提款
        </Button>
      </div>
      <div className="total">
        <Table
          loading={loading}
          columns={columns}
          dataSource={isConnected && chainId === 11155111 ? todoList : []}
          pagination={{ pageSize: 6, showTotal }}
        />
      </div>
      <div className="send-module">
        <Input
          value={msg}
          count={{
            show: true,
            max: 50,
          }}
          maxLength={50}
          placeholder="请输入消息内容"
          onInput={(e: React.ChangeEvent<HTMLInputElement>) =>
            setMsg(e.target.value)
          }
        ></Input>

        <Button
          style={{ color: "white" }}
          type="primary"
          loading={isLoading && isPending}
          onClick={publishMsg}
          disabled={!isConnected || !msg}
        >
          {isPending ? "确认中..." : "发布消息"}
        </Button>
      </div>
    </div>
  );
}

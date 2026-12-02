import { SQSClient, SendMessageCommand } from "@aws-sdk/client-sqs";

let sqsClient = new SQSClient({ region: "us-west-2" });

async function sendMessage(): Promise<void> {
    const sqs_url = "https://sqs.us-west-2.amazonaws.com/082114244043/cs340Queue";
    const messageBody = "Super special message to make sure stuff is working";

    const params = {
        DelaySeconds: 10,
        MessageBody: messageBody,
        QueueUrl: sqs_url,
    };

    try {
        const data = await sqsClient.send(new SendMessageCommand(params));
        console.log("Success, message sent. MessageID:", data.MessageId);
    } catch (err) {
        throw err;
    }
}

sendMessage();
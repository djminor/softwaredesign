"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_sqs_1 = require("@aws-sdk/client-sqs");
let sqsClient = new client_sqs_1.SQSClient({ region: "us-west-2" });
async function sendMessage() {
    const sqs_url = "https://sqs.us-west-2.amazonaws.com/082114244043/cs340Queue";
    const messageBody = "Super special message to make sure stuff is working";
    const params = {
        DelaySeconds: 10,
        MessageBody: messageBody,
        QueueUrl: sqs_url,
    };
    try {
        const data = await sqsClient.send(new client_sqs_1.SendMessageCommand(params));
        console.log("Success, message sent. MessageID:", data.MessageId);
    }
    catch (err) {
        throw err;
    }
}
sendMessage();
//# sourceMappingURL=SqsClient.js.map
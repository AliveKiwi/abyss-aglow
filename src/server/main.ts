import { createServer } from 'node:http'
import { serverAddress } from './address'
import { handleRequest } from './http/health'

createServer(handleRequest).listen(serverAddress)

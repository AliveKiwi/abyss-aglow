import { createServer } from 'node:http'
import { handleRequest } from './http/health'

createServer(handleRequest).listen(3000, '127.0.0.1')

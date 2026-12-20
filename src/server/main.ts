import { serverAddress } from './address'
import { createGameServer } from './http/server'

createGameServer().listen(serverAddress)
